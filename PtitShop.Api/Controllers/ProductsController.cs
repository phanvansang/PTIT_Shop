using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PtitShop.Api.Data;
using PtitShop.Api.DTOs;
using PtitShop.Api.Entities;
using PtitShop.Api.Services;

namespace PtitShop.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProductsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly DbSeeder _seeder;
    private readonly IConfiguration _config;

    public ProductsController(AppDbContext db, DbSeeder seeder, IConfiguration config)
    {
        _db = db;
        _seeder = seeder;
        _config = config;
    }

    /// <summary>
    /// Lấy danh sách sản phẩm có tìm kiếm, lọc, sắp xếp và phân trang.
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<PagedResult<ProductListItemDto>>> GetProducts([FromQuery] ProductQueryParams q)
    {
        var page = Math.Max(1, q.Page);
        var pageSize = Math.Clamp(q.PageSize, 1, 100);

        var query = _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.Brand)
            .Include(p => p.Specs)
            .AsQueryable();

        var isAdmin = User.IsInRole("Admin");
        if (!q.IncludeInactive || !isAdmin)
            query = query.Where(p => p.IsActive);

        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var term = q.Search.Trim();
            query = query.Where(p =>
                p.Name.Contains(term) ||
                p.Sku.Contains(term) ||
                (p.Brand != null && p.Brand.Name.Contains(term)) ||
                p.Category.Name.Contains(term));
        }

        if (q.CategoryId.HasValue)
            query = query.Where(p => p.CategoryId == q.CategoryId.Value);

        if (!string.IsNullOrWhiteSpace(q.CategorySlug))
            query = query.Where(p => p.Category.Slug == q.CategorySlug.Trim());

        if (q.BrandId.HasValue)
            query = query.Where(p => p.BrandId == q.BrandId.Value);

        if (q.MinPrice.HasValue)
            query = query.Where(p => p.Price >= q.MinPrice.Value);

        if (q.MaxPrice.HasValue)
            query = query.Where(p => p.Price <= q.MaxPrice.Value);

        if (!string.IsNullOrWhiteSpace(q.Retailer))
            query = query.Where(p => p.Retailer == q.Retailer.Trim());

        if (q.FeaturedOnly == true)
            query = query.Where(p => p.IsFeatured);

        query = (q.SortBy?.ToLowerInvariant()) switch
        {
            "price_asc" => query.OrderBy(p => p.Price).ThenBy(p => p.Id),
            "price_desc" => query.OrderByDescending(p => p.Price).ThenBy(p => p.Id),
            "score" => query.OrderByDescending(p => p.Score ?? 0).ThenBy(p => p.Rank ?? 9999),
            "pp" => query.OrderByDescending(p => p.PpScore ?? 0).ThenByDescending(p => p.Score ?? 0),
            "sold" => query.OrderByDescending(p => p.SoldUnits).ThenByDescending(p => p.Score ?? 0),
            "newest" => query.OrderByDescending(p => p.CreatedAt).ThenByDescending(p => p.Id),
            _ => query.OrderBy(p => p.Rank ?? 9999).ThenByDescending(p => p.Score ?? 0).ThenBy(p => p.Id)
        };

        var totalCount = await query.CountAsync();
        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        var dtoItems = items.Select(MapListItem).ToList();
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

        return Ok(new PagedResult<ProductListItemDto>(dtoItems, totalCount, page, pageSize, totalPages));
    }

    /// <summary>
    /// Xem chi tiết thông tin sản phẩm, thông số kỹ thuật, điểm xếp hạng và đánh giá.
    /// </summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ProductDetailDto>> GetProductById(int id)
    {
        var product = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.Brand)
            .Include(p => p.Specs.OrderBy(s => s.DisplayOrder))
            .Include(p => p.Images.OrderBy(i => i.DisplayOrder))
            .Include(p => p.ScoreMetrics.OrderBy(m => m.DisplayOrder))
            .Include(p => p.Reviews.OrderByDescending(r => r.CreatedAt))
                .ThenInclude(r => r.User)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (product is null)
            return NotFound(new { message = "Không tìm thấy sản phẩm." });

        return Ok(MapDetail(product));
    }

    /// <summary>
    /// Lấy chi tiết sản phẩm theo SKU.
    /// </summary>
    [HttpGet("by-sku/{sku}")]
    public async Task<ActionResult<ProductDetailDto>> GetProductBySku(string sku)
    {
        var product = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.Brand)
            .Include(p => p.Specs.OrderBy(s => s.DisplayOrder))
            .Include(p => p.Images.OrderBy(i => i.DisplayOrder))
            .Include(p => p.ScoreMetrics.OrderBy(m => m.DisplayOrder))
            .Include(p => p.Reviews.OrderByDescending(r => r.CreatedAt))
                .ThenInclude(r => r.User)
            .FirstOrDefaultAsync(p => p.Sku == sku);

        if (product is null)
            return NotFound(new { message = "Không tìm thấy sản phẩm theo SKU." });

        return Ok(MapDetail(product));
    }

    /// <summary>
    /// Bảng xếp hạng sản phẩm điểm cao nhất theo danh mục.
    /// </summary>
    [HttpGet("top-ranked")]
    public async Task<ActionResult<List<ProductListItemDto>>> GetTopRanked(
        [FromQuery] int? categoryId,
        [FromQuery] int limit = 10)
    {
        limit = Math.Clamp(limit, 1, 50);
        var query = _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.Brand)
            .Include(p => p.Specs)
            .Where(p => p.IsActive);

        if (categoryId.HasValue)
            query = query.Where(p => p.CategoryId == categoryId.Value);

        var items = await query
            .OrderBy(p => p.Rank ?? 9999)
            .ThenByDescending(p => p.Score ?? 0)
            .Take(limit)
            .ToListAsync();

        return Ok(items.Select(MapListItem).ToList());
    }

    /// <summary>
    /// So sánh chi tiết thông số kỹ thuật nhiều sản phẩm (ví dụ: ?ids=1,2,3).
    /// </summary>
    [HttpGet("compare")]
    public async Task<ActionResult<List<ProductDetailDto>>> CompareProducts([FromQuery] string ids)
    {
        if (string.IsNullOrWhiteSpace(ids))
            return BadRequest(new { message = "Vui lòng truyền danh sách ID sản phẩm cần so sánh." });

        var idList = ids.Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => int.TryParse(s.Trim(), out var v) ? v : 0)
            .Where(v => v > 0)
            .Distinct()
            .Take(4)
            .ToList();

        if (idList.Count == 0)
            return BadRequest(new { message = "Danh sách ID không hợp lệ." });

        var products = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.Brand)
            .Include(p => p.Specs.OrderBy(s => s.DisplayOrder))
            .Include(p => p.Images.OrderBy(i => i.DisplayOrder))
            .Include(p => p.ScoreMetrics.OrderBy(m => m.DisplayOrder))
            .Include(p => p.Reviews)
                .ThenInclude(r => r.User)
            .Where(p => idList.Contains(p.Id) && p.IsActive)
            .ToListAsync();

        if (products.Count > 1 && products.Select(p => p.CategoryId).Distinct().Count() > 1)
            return BadRequest(new { message = "Chỉ có thể so sánh các sản phẩm cùng danh mục." });

        return Ok(products.Select(MapDetail).ToList());
    }

    /// <summary>
    /// [Admin] Tạo sản phẩm mới kèm thông số kỹ thuật.
    /// </summary>
    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<ProductDetailDto>> CreateProduct([FromBody] CreateProductRequest req)
    {
        var category = await _db.Categories.FindAsync(req.CategoryId);
        if (category is null)
            return BadRequest(new { message = "Danh mục không tồn tại." });

        if (req.BrandId.HasValue && !await _db.Brands.AnyAsync(b => b.Id == req.BrandId.Value))
            return BadRequest(new { message = "Thương hiệu không tồn tại." });

        var slug = SlugHelper.ToSlug(req.Name);
        var sku = string.IsNullOrWhiteSpace(req.Sku)
            ? $"{category.Slug}-{slug}-{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}"
            : req.Sku.Trim();

        if (sku.Length > 195) sku = sku[..195];

        if (await _db.Products.AnyAsync(p => p.Sku == sku))
            return Conflict(new { message = $"SKU '{sku}' đã tồn tại." });

        var product = new Product
        {
            Sku = sku,
            Name = req.Name.Trim(),
            Slug = slug.Length > 210 ? slug[..210] : slug,
            CategoryId = req.CategoryId,
            BrandId = req.BrandId,
            Price = req.Price,
            OriginalPrice = req.OriginalPrice,
            PriceMillionDisplay = req.Price >= 1_000_000 ? $"{req.Price / 1_000_000m:0.##}" : null,
            StockQuantity = req.StockQuantity,
            Score = req.Score,
            PpScore = req.PpScore,
            Rank = req.Rank,
            Retailer = req.Retailer?.Trim() ?? "ptitshop.vn",
            RetailerUrl = req.RetailerUrl?.Trim(),
            ImageUrl = req.ImageUrl?.Trim(),
            Description = req.Description?.Trim(),
            IsActive = req.IsActive,
            IsFeatured = req.IsFeatured,
            CheckedOn = DateTime.UtcNow.ToString("yyyy-MM-dd")
        };

        if (req.Specs is not null)
        {
            int order = 1;
            foreach (var sp in req.Specs)
            {
                product.Specs.Add(new ProductSpec
                {
                    SectionName = string.IsNullOrWhiteSpace(sp.SectionName) ? "Thông số kỹ thuật" : sp.SectionName.Trim(),
                    FieldName = sp.FieldName.Trim(),
                    Value = sp.Value.Trim(),
                    Unit = sp.Unit?.Trim(),
                    DisplayOrder = order++
                });
            }
        }

        _db.Products.Add(product);
        await _db.SaveChangesAsync();

        var detail = await LoadProductDetailAsync(product.Id);
        return CreatedAtAction(nameof(GetProductById), new { id = product.Id }, detail);
    }

    /// <summary>
    /// [Admin] Cập nhật đầy đủ thông tin sản phẩm.
    /// </summary>
    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ProductDetailDto>> UpdateProduct(int id, [FromBody] UpdateProductRequest req)
    {
        var product = await _db.Products
            .Include(p => p.Specs)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (product is null)
            return NotFound(new { message = "Không tìm thấy sản phẩm." });

        if (!await _db.Categories.AnyAsync(c => c.Id == req.CategoryId))
            return BadRequest(new { message = "Danh mục không tồn tại." });

        if (req.BrandId.HasValue && !await _db.Brands.AnyAsync(b => b.Id == req.BrandId.Value))
            return BadRequest(new { message = "Thương hiệu không tồn tại." });

        product.Name = req.Name.Trim();
        var slug = SlugHelper.ToSlug(req.Name);
        product.Slug = slug.Length > 210 ? slug[..210] : slug;
        product.CategoryId = req.CategoryId;
        product.BrandId = req.BrandId;
        product.Price = req.Price;
        product.OriginalPrice = req.OriginalPrice;
        product.PriceMillionDisplay = req.Price >= 1_000_000 ? $"{req.Price / 1_000_000m:0.##}" : null;
        product.StockQuantity = req.StockQuantity;
        product.Score = req.Score;
        product.PpScore = req.PpScore;
        product.Rank = req.Rank;
        product.Retailer = req.Retailer?.Trim();
        product.RetailerUrl = req.RetailerUrl?.Trim();
        product.ImageUrl = req.ImageUrl?.Trim();
        product.Description = req.Description?.Trim();
        product.IsActive = req.IsActive;
        product.IsFeatured = req.IsFeatured;
        product.UpdatedAt = DateTime.UtcNow;

        if (req.Specs is not null)
        {
            _db.ProductSpecs.RemoveRange(product.Specs);
            int order = 1;
            foreach (var sp in req.Specs)
            {
                product.Specs.Add(new ProductSpec
                {
                    SectionName = string.IsNullOrWhiteSpace(sp.SectionName) ? "Thông số kỹ thuật" : sp.SectionName.Trim(),
                    FieldName = sp.FieldName.Trim(),
                    Value = sp.Value.Trim(),
                    Unit = sp.Unit?.Trim(),
                    DisplayOrder = order++
                });
            }
        }

        await _db.SaveChangesAsync();
        var detail = await LoadProductDetailAsync(product.Id);
        return Ok(detail);
    }

    private async Task<ProductDetailDto?> LoadProductDetailAsync(int id)
    {
        var product = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.Brand)
            .Include(p => p.Specs.OrderBy(s => s.DisplayOrder))
            .Include(p => p.Images.OrderBy(i => i.DisplayOrder))
            .Include(p => p.ScoreMetrics.OrderBy(m => m.DisplayOrder))
            .Include(p => p.Reviews.OrderByDescending(r => r.CreatedAt))
                .ThenInclude(r => r.User)
            .FirstOrDefaultAsync(p => p.Id == id);

        return product is null ? null : MapDetail(product);
    }

    /// <summary>
    /// [Admin] Cập nhật nhanh số lượng tồn kho và trạng thái kinh doanh.
    /// </summary>
    [Authorize(Roles = "Admin")]
    [HttpPatch("{id:int}/stock")]
    public async Task<IActionResult> UpdateStock(int id, [FromBody] UpdateStockRequest req)
    {
        var product = await _db.Products.FindAsync(id);
        if (product is null)
            return NotFound(new { message = "Không tìm thấy sản phẩm." });

        product.StockQuantity = req.StockQuantity;
        if (req.IsActive.HasValue)
            product.IsActive = req.IsActive.Value;
        product.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok(new { product.Id, product.StockQuantity, product.IsActive });
    }

    /// <summary>
    /// [Admin] Xóa sản phẩm.
    /// </summary>
    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteProduct(int id)
    {
        var product = await _db.Products.FindAsync(id);
        if (product is null)
            return NotFound(new { message = "Không tìm thấy sản phẩm." });

        var hasOrders = await _db.OrderItems.AnyAsync(oi => oi.ProductId == id);
        if (hasOrders)
        {
            product.IsActive = false;
            product.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
            return Ok(new { message = "Sản phẩm đã có đơn hàng nên đã được chuyển sang trạng thái ngừng kinh doanh." });
        }

        _db.Products.Remove(product);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Đã xóa sản phẩm thành công." });
    }

    /// <summary>
    /// Gửi đánh giá cho sản phẩm (yêu cầu đăng nhập).
    /// </summary>
    [Authorize]
    [HttpPost("{id:int}/reviews")]
    public async Task<ActionResult<ProductReviewDto>> AddReview(int id, [FromBody] CreateReviewRequest req)
    {
        var product = await _db.Products.FindAsync(id);
        if (product is null)
            return NotFound(new { message = "Không tìm thấy sản phẩm." });

        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var user = await _db.Users.FindAsync(userId);

        var review = new ProductReview
        {
            ProductId = id,
            UserId = userId,
            Rating = req.Rating,
            Comment = req.Comment.Trim()
        };

        _db.ProductReviews.Add(review);
        await _db.SaveChangesAsync();

        return Ok(new ProductReviewDto(
            review.Id,
            review.UserId,
            user?.FullName ?? "Khách hàng",
            review.Rating,
            review.Comment,
            review.CreatedAt));
    }

    /// <summary>
    /// [Admin] Import thêm dữ liệu từ file JSON được cấu hình trong SeedData:JsonFilePath.
    /// </summary>
    [Authorize(Roles = "Admin")]
    [HttpPost("import-json")]
    public async Task<ActionResult<ImportResult>> ImportJson()
    {
        var configuredPath = _config["SeedData:JsonFilePath"] ?? "../data.json";
        var fullPath = Path.GetFullPath(configuredPath, AppContext.BaseDirectory);
        if (!System.IO.File.Exists(fullPath))
            fullPath = Path.GetFullPath(configuredPath, Directory.GetCurrentDirectory());

        var result = await _seeder.ImportFromJsonAsync(fullPath, skipIfProductsExist: false);
        return Ok(result);
    }

    private static ProductListItemDto MapListItem(Product p) => new(
        p.Id,
        p.Sku,
        p.Name,
        p.Slug,
        p.CategoryId,
        p.Category.Name,
        p.Category.Icon ?? "🏠",
        p.BrandId,
        p.Brand?.Name,
        p.Price,
        p.OriginalPrice,
        p.Currency,
        p.StockQuantity,
        p.SoldUnits,
        p.SoldDisplay,
        p.Score,
        p.PpScore,
        p.Rank,
        p.Retailer,
        p.ImageUrl,
        p.IsActive,
        p.IsFeatured,
        p.Specs
            .OrderBy(s => s.DisplayOrder)
            .Take(3)
            .Select(s => new ProductSpecDto(s.Id, s.SectionName, s.FieldName, s.Value, s.Unit, s.DisplayOrder))
            .ToList()
    );

    private static ProductDetailDto MapDetail(Product p) => new(
        p.Id,
        p.Sku,
        p.Name,
        p.Slug,
        p.CategoryId,
        p.Category.Name,
        p.Category.Slug,
        p.Category.Icon ?? "🏠",
        p.BrandId,
        p.Brand?.Name,
        p.Price,
        p.OriginalPrice,
        p.Currency,
        p.PriceMillionDisplay,
        p.StockQuantity,
        p.SoldUnits,
        p.SoldDisplay,
        p.Score,
        p.PpScore,
        p.Rank,
        p.BoardId,
        p.Retailer,
        p.RetailerUrl,
        p.SourceUrl,
        p.ImageUrl,
        p.Description,
        p.IsActive,
        p.IsFeatured,
        p.CheckedOn,
        p.CreatedAt,
        p.UpdatedAt,
        p.Reviews.Count > 0 ? Math.Round(p.Reviews.Average(r => r.Rating), 1) : 0,
        p.Reviews.Count,
        p.Images.OrderBy(i => i.DisplayOrder).Select(i => new ProductImageDto(i.Id, i.Url, i.SourceUrl, i.FileName, i.ContentType, i.Width, i.Height, i.DisplayOrder)).ToList(),
        p.Specs.Select(s => new ProductSpecDto(s.Id, s.SectionName, s.FieldName, s.Value, s.Unit, s.DisplayOrder)).ToList(),
        p.ScoreMetrics.Select(m => new ProductScoreMetricDto(m.Id, m.Label, m.Value, m.DisplayOrder)).ToList(),
        p.Reviews.Select(r => new ProductReviewDto(r.Id, r.UserId, r.User.FullName, r.Rating, r.Comment, r.CreatedAt)).ToList()
    );
}
