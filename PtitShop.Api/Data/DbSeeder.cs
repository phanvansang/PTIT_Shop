using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PtitShop.Api.Entities;
using PtitShop.Api.Services;

namespace PtitShop.Api.Data;

public class DbSeeder
{
    private readonly AppDbContext _db;
    private readonly ILogger<DbSeeder> _logger;

    public DbSeeder(AppDbContext db, ILogger<DbSeeder> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task SeedDefaultUsersAsync()
    {
        if (!await _db.Users.AnyAsync(u => u.Username == "admin"))
        {
            _db.Users.Add(new User
            {
                Username = "admin",
                Email = "admin@ptitshop.vn",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123"),
                FullName = "Quản trị viên PTIT Shop",
                Phone = "0900123456",
                Address = "Km10 Nguyễn Trãi, Hà Đông, Hà Nội",
                Role = "Admin",
                IsActive = true
            });
        }

        if (!await _db.Users.AnyAsync(u => u.Username == "khachhang"))
        {
            _db.Users.Add(new User
            {
                Username = "khachhang",
                Email = "khachhang@ptitshop.vn",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("User@123"),
                FullName = "Nguyễn Văn An",
                Phone = "0988777666",
                Address = "Số 12 Trần Phú, Hà Đông, Hà Nội",
                Role = "Customer",
                IsActive = true
            });
        }

        await _db.SaveChangesAsync();
    }

    public async Task<ImportResult> ImportFromJsonAsync(string jsonFilePath, bool skipIfProductsExist = true)
    {
        if (!File.Exists(jsonFilePath))
        {
            _logger.LogWarning("Seed JSON file not found at {Path}", jsonFilePath);
            return new ImportResult(0, 0, 0, $"Không tìm thấy file JSON tại {jsonFilePath}");
        }

        var existingProductCount = await _db.Products.CountAsync();
        var backfillImagesOnly = skipIfProductsExist && existingProductCount > 0;
        if (backfillImagesOnly && !await _db.Products.AnyAsync(p => p.ImageUrl == null || p.ImageUrl == ""))
        {
            return new ImportResult(0, 0, 0, "Dữ liệu sản phẩm đã tồn tại trong database.");
        }

        _logger.LogInformation("Importing products from {Path}...", jsonFilePath);

        await using var stream = File.OpenRead(jsonFilePath);
        using var doc = await JsonDocument.ParseAsync(stream);

        if (doc.RootElement.ValueKind != JsonValueKind.Array)
        {
            return new ImportResult(0, 0, 0, "File JSON không đúng định dạng mảng sản phẩm.");
        }

        var existingCategories = await _db.Categories.ToDictionaryAsync(c => c.Slug, StringComparer.OrdinalIgnoreCase);
        var existingBrands = await _db.Brands.ToDictionaryAsync(b => b.Slug, StringComparer.OrdinalIgnoreCase);
        var existingProductsBySku = await _db.Products.ToDictionaryAsync(p => p.Sku, StringComparer.OrdinalIgnoreCase);
        var existingSkus = new HashSet<string>(existingProductsBySku.Keys, StringComparer.OrdinalIgnoreCase);

        int categoriesAdded = 0;
        int brandsAdded = 0;
        int productsAdded = 0;
        int imagesUpdated = 0;
        int categoryOrder = existingCategories.Count + 1;

        var newProducts = new List<Product>();

        foreach (var item in doc.RootElement.EnumerateArray())
        {
            var productName = GetString(item, "product_name") ?? GetString(item, "detail_name");
            if (string.IsNullOrWhiteSpace(productName)) continue;

            var sku = GetString(item, "published_sku") ?? GetString(item, "rank_anchor") ?? SlugHelper.ToSlug(productName);
            if (sku.Length > 195) sku = sku[..195];

            var imageUrl = Truncate(GetImageUrl(item), 495);
            var galleryImages = GetGalleryImages(item);
            if (existingProductsBySku.TryGetValue(sku, out var existingProduct))
            {
                if (string.IsNullOrWhiteSpace(existingProduct.ImageUrl) && !string.IsNullOrWhiteSpace(imageUrl))
                {
                    existingProduct.ImageUrl = imageUrl;
                    imagesUpdated++;
                }
                if (existingProduct.Images.Count == 0)
                    AddGalleryImages(existingProduct, galleryImages);
                continue;
            }

            if (backfillImagesOnly) continue;
            if (existingSkus.Contains(sku)) continue;
            existingSkus.Add(sku);

            var categoryName = GetString(item, "category") ?? "Đồ gia dụng khác";
            var categorySlug = SlugHelper.ToSlug(categoryName);

            if (!existingCategories.TryGetValue(categorySlug, out var category))
            {
                category = new Category
                {
                    Name = categoryName,
                    Slug = categorySlug,
                    BoardId = GetString(item, "board_id"),
                    Icon = SlugHelper.GetCategoryIcon(categoryName),
                    Description = $"Các sản phẩm {categoryName} chính hãng, đánh giá xếp hạng chi tiết.",
                    DisplayOrder = categoryOrder++,
                    IsActive = true
                };
                _db.Categories.Add(category);
                existingCategories[categorySlug] = category;
                categoriesAdded++;
            }

            var brandName = SlugHelper.ResolveBrandName(GetString(item, "published_brand"), productName);
            var brandSlug = SlugHelper.ToSlug(brandName);

            if (!existingBrands.TryGetValue(brandSlug, out var brand))
            {
                brand = new Brand
                {
                    Name = brandName,
                    Slug = brandSlug,
                    Description = $"Thương hiệu {brandName}",
                    IsActive = true
                };
                _db.Brands.Add(brand);
                existingBrands[brandSlug] = brand;
                brandsAdded++;
            }

            var priceVnd = GetDecimal(item, "price_vnd") ?? 0m;
            var soldUnits = GetInt(item, "sold_units") ?? 0;
            var rank = GetInt(item, "rank");
            var score = GetDouble(item, "score");
            var pp = GetDouble(item, "pp");

            string? description = null;
            if (item.TryGetProperty("detail_structured_data", out var structuredEl) && structuredEl.ValueKind == JsonValueKind.Array)
            {
                foreach (var sd in structuredEl.EnumerateArray())
                {
                    var desc = GetString(sd, "description");
                    if (!string.IsNullOrWhiteSpace(desc))
                    {
                        description = desc;
                        break;
                    }
                }
            }

            description ??= $"{productName} - Sản phẩm thuộc danh mục {categoryName}, thương hiệu {brandName}.";
            if (description.Length > 1990) description = description[..1990];

            var slug = SlugHelper.ToSlug(productName);
            if (slug.Length > 210) slug = slug[..210];

            var product = new Product
            {
                Sku = sku,
                Name = productName.Length > 295 ? productName[..295] : productName,
                Slug = slug,
                Category = category,
                Brand = brand,
                Price = priceVnd,
                OriginalPrice = priceVnd > 0 ? Math.Round(priceVnd * 1.12m / 10000m) * 10000m : null,
                Currency = GetString(item, "currency") ?? "VND",
                PriceMillionDisplay = GetString(item, "price_million_display"),
                StockQuantity = 30 + (Math.Abs(sku.GetHashCode()) % 70),
                SoldUnits = soldUnits,
                SoldDisplay = GetString(item, "sold_display"),
                Score = score,
                PpScore = pp,
                Rank = rank,
                BoardId = GetString(item, "board_id"),
                Retailer = GetString(item, "retailer"),
                RetailerUrl = Truncate(GetString(item, "retailer_url"), 495),
                SourceUrl = Truncate(GetString(item, "product_url"), 495),
                ImageUrl = imageUrl,
                Description = description,
                IsActive = true,
                IsFeatured = rank is <= 3 && score >= 65,
                CheckedOn = GetString(item, "checked_on") ?? GetString(item, "board_updated_on")
            };
            AddGalleryImages(product, galleryImages);

            // Add ranking_specs
            int specOrder = 1;
            var addedSpecKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            if (item.TryGetProperty("ranking_specs", out var rSpecs) && rSpecs.ValueKind == JsonValueKind.Array)
            {
                foreach (var sp in rSpecs.EnumerateArray())
                {
                    var field = GetString(sp, "field");
                    var value = GetString(sp, "value");
                    var unit = GetString(sp, "unit");
                    if (string.IsNullOrWhiteSpace(field) || string.IsNullOrWhiteSpace(value)) continue;

                    var key = $"Thông số nổi bật|{field}";
                    if (!addedSpecKeys.Add(key)) continue;

                    product.Specs.Add(new ProductSpec
                    {
                        SectionName = "Thông số nổi bật",
                        FieldName = Truncate(field, 195)!,
                        Value = Truncate(value, 990)!,
                        Unit = Truncate(unit, 45),
                        DisplayOrder = specOrder++
                    });
                }
            }

            // Add clean detail_spec_sections (exclude scraped JS/JSON-LD noise)
            if (item.TryGetProperty("detail_spec_sections", out var sections) && sections.ValueKind == JsonValueKind.Array)
            {
                foreach (var sec in sections.EnumerateArray())
                {
                    var heading = GetString(sec, "heading") ?? "Thông số kỹ thuật";
                    if (heading.Contains("nguyên bản", StringComparison.OrdinalIgnoreCase)) continue;

                    if (!sec.TryGetProperty("rows", out var rows) || rows.ValueKind != JsonValueKind.Array) continue;

                    foreach (var row in rows.EnumerateArray())
                    {
                        var field = GetString(row, "field");
                        var value = GetString(row, "value");
                        if (string.IsNullOrWhiteSpace(field) || string.IsNullOrWhiteSpace(value)) continue;
                        if (IsNoiseSpec(field, value)) continue;

                        var key = $"{heading}|{field}";
                        if (!addedSpecKeys.Add(key)) continue;

                        product.Specs.Add(new ProductSpec
                        {
                            SectionName = Truncate(heading, 115)!,
                            FieldName = Truncate(field, 195)!,
                            Value = Truncate(value, 990)!,
                            DisplayOrder = specOrder++
                        });
                    }
                }
            }

            // Add detail_score_metrics
            if (item.TryGetProperty("detail_score_metrics", out var metrics) && metrics.ValueKind == JsonValueKind.Array)
            {
                int metricOrder = 1;
                foreach (var m in metrics.EnumerateArray())
                {
                    var label = GetString(m, "label");
                    var value = GetString(m, "value");
                    if (string.IsNullOrWhiteSpace(label) || string.IsNullOrWhiteSpace(value)) continue;

                    product.ScoreMetrics.Add(new ProductScoreMetric
                    {
                        Label = Truncate(label, 115)!,
                        Value = Truncate(value, 115)!,
                        DisplayOrder = metricOrder++
                    });
                }
            }

            newProducts.Add(product);
            productsAdded++;
        }

        // Startup seeding can backfill image URLs without inserting duplicate products.
        if (backfillImagesOnly)
        {
            await _db.SaveChangesAsync();
            _logger.LogInformation("Backfilled image URLs for {Images} existing products.", imagesUpdated);
            return new ImportResult(0, 0, 0, $"Đã cập nhật ảnh cho {imagesUpdated} sản phẩm từ file JSON.");
        }

        // Save categories and brands first, then batch-save products
        await _db.SaveChangesAsync();

        const int batchSize = 200;
        for (int i = 0; i < newProducts.Count; i += batchSize)
        {
            var batch = newProducts.Skip(i).Take(batchSize).ToList();
            _db.Products.AddRange(batch);
            await _db.SaveChangesAsync();
        }

        _logger.LogInformation("Imported {Categories} categories, {Brands} brands, {Products} products.",
            categoriesAdded, brandsAdded, productsAdded);

        return new ImportResult(categoriesAdded, brandsAdded, productsAdded,
            $"Đã import thành công {productsAdded} sản phẩm, {categoriesAdded} danh mục, {brandsAdded} thương hiệu.");
    }

    private static void AddGalleryImages(Product product, IReadOnlyList<JsonElement> images)
    {
        for (var index = 0; index < images.Count; index++)
        {
            var image = images[index];
            var url = GetString(image, "url") ?? GetString(image, "image_url");
            if (string.IsNullOrWhiteSpace(url)) continue;
            product.Images.Add(new ProductImage
            {
                Url = Truncate(url, 495)!,
                SourceUrl = Truncate(GetString(image, "source_url"), 495),
                FileName = Truncate(GetString(image, "filename"), 245),
                ContentType = Truncate(GetString(image, "content_type"), 45),
                Width = GetInt(image, "width"),
                Height = GetInt(image, "height"),
                DisplayOrder = index + 1
            });
        }
    }

    private static IReadOnlyList<JsonElement> GetGalleryImages(JsonElement item)
    {
        if (item.TryGetProperty("images", out var images) && images.ValueKind == JsonValueKind.Array)
            return images.EnumerateArray().ToList();
        return Array.Empty<JsonElement>();
    }

    private static bool IsNoiseSpec(string field, string value)
    {
        if (field.StartsWith("\"") || field.StartsWith(",") || field.Contains("@context") || field.Contains("script.") || field.Contains("gtag("))
            return true;
        if (value.Contains("schema.org") || value.Contains("googletagmanager") || value.Contains("function("))
            return true;
        return false;
    }

    private static string? Truncate(string? s, int maxLen) =>
        s is null ? null : (s.Length <= maxLen ? s : s[..maxLen]);

    private static string? GetImageUrl(JsonElement item)
    {
        var imageUrl = GetString(item, "image_url") ?? GetString(item, "imageUrl");
        if (!string.IsNullOrWhiteSpace(imageUrl)) return imageUrl;

        if (item.TryGetProperty("image_urls", out var imageUrls) && imageUrls.ValueKind == JsonValueKind.Array)
        {
            foreach (var image in imageUrls.EnumerateArray())
            {
                if (image.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(image.GetString()))
                    return image.GetString()!.Trim();
            }
        }

        return null;
    }

    private static string? GetString(JsonElement el, string prop)
    {
        if (!el.TryGetProperty(prop, out var val)) return null;
        return val.ValueKind == JsonValueKind.String ? val.GetString()?.Trim() : null;
    }

    private static int? GetInt(JsonElement el, string prop)
    {
        if (!el.TryGetProperty(prop, out var val)) return null;
        if (val.ValueKind == JsonValueKind.Number && val.TryGetInt32(out var i)) return i;
        return null;
    }

    private static double? GetDouble(JsonElement el, string prop)
    {
        if (!el.TryGetProperty(prop, out var val)) return null;
        if (val.ValueKind == JsonValueKind.Number && val.TryGetDouble(out var d)) return d;
        return null;
    }

    private static decimal? GetDecimal(JsonElement el, string prop)
    {
        if (!el.TryGetProperty(prop, out var val)) return null;
        if (val.ValueKind == JsonValueKind.Number && val.TryGetDecimal(out var d)) return d;
        return null;
    }
}

public record ImportResult(int CategoriesAdded, int BrandsAdded, int ProductsAdded, string Message);
