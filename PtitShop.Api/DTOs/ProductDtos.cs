using System.ComponentModel.DataAnnotations;

namespace PtitShop.Api.DTOs;

public record ProductQueryParams(
    string? Search = null,
    int? CategoryId = null,
    string? CategorySlug = null,
    int? BrandId = null,
    decimal? MinPrice = null,
    decimal? MaxPrice = null,
    string? Retailer = null,
    bool? FeaturedOnly = null,
    bool IncludeInactive = false,
    string? SortBy = "rank",
    int Page = 1,
    int PageSize = 20
);

public record ProductSpecDto(
    int Id,
    string SectionName,
    string FieldName,
    string Value,
    string? Unit,
    int DisplayOrder
);

public record ProductScoreMetricDto(
    int Id,
    string Label,
    string Value,
    int DisplayOrder
);

public record ProductReviewDto(
    int Id,
    int UserId,
    string UserFullName,
    int Rating,
    string Comment,
    DateTime CreatedAt
);

public record ProductImageDto(
    int Id,
    string Url,
    string? SourceUrl,
    string? FileName,
    string? ContentType,
    int? Width,
    int? Height,
    int DisplayOrder
);

public record ProductListItemDto(
    int Id,
    string Sku,
    string Name,
    string Slug,
    int CategoryId,
    string CategoryName,
    string CategoryIcon,
    int? BrandId,
    string? BrandName,
    decimal Price,
    decimal? OriginalPrice,
    string Currency,
    int StockQuantity,
    int SoldUnits,
    string? SoldDisplay,
    double? Score,
    double? PpScore,
    int? Rank,
    string? Retailer,
    string? ImageUrl,
    bool IsActive,
    bool IsFeatured,
    List<ProductSpecDto> HighlightSpecs
);

public record ProductDetailDto(
    int Id,
    string Sku,
    string Name,
    string Slug,
    int CategoryId,
    string CategoryName,
    string CategorySlug,
    string CategoryIcon,
    int? BrandId,
    string? BrandName,
    decimal Price,
    decimal? OriginalPrice,
    string Currency,
    string? PriceMillionDisplay,
    int StockQuantity,
    int SoldUnits,
    string? SoldDisplay,
    double? Score,
    double? PpScore,
    int? Rank,
    string? BoardId,
    string? Retailer,
    string? RetailerUrl,
    string? SourceUrl,
    string? ImageUrl,
    string? Description,
    bool IsActive,
    bool IsFeatured,
    string? CheckedOn,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    double AverageRating,
    int ReviewCount,
    List<ProductImageDto> Images,
    List<ProductSpecDto> Specs,
    List<ProductScoreMetricDto> ScoreMetrics,
    List<ProductReviewDto> Reviews
);

public record UpsertProductSpecRequest(
    string SectionName,
    [Required] string FieldName,
    [Required] string Value,
    string? Unit
);

public record CreateProductRequest(
    [Required, MaxLength(300)] string Name,
    [MaxLength(200)] string? Sku,
    [Required] int CategoryId,
    int? BrandId,
    [Range(0, double.MaxValue)] decimal Price,
    decimal? OriginalPrice,
    [Range(0, int.MaxValue)] int StockQuantity = 50,
    double? Score = null,
    double? PpScore = null,
    int? Rank = null,
    string? Retailer = "ptitshop.vn",
    string? RetailerUrl = null,
    string? ImageUrl = null,
    string? Description = null,
    bool IsActive = true,
    bool IsFeatured = false,
    List<UpsertProductSpecRequest>? Specs = null
);

public record UpdateProductRequest(
    [Required, MaxLength(300)] string Name,
    [Required] int CategoryId,
    int? BrandId,
    [Range(0, double.MaxValue)] decimal Price,
    decimal? OriginalPrice,
    [Range(0, int.MaxValue)] int StockQuantity,
    double? Score,
    double? PpScore,
    int? Rank,
    string? Retailer,
    string? RetailerUrl,
    string? ImageUrl,
    string? Description,
    bool IsActive,
    bool IsFeatured,
    List<UpsertProductSpecRequest>? Specs = null
);

public record UpdateStockRequest(
    [Range(0, int.MaxValue)] int StockQuantity,
    bool? IsActive = null
);

public record CreateReviewRequest(
    [Range(1, 5)] int Rating,
    [Required, MaxLength(1000)] string Comment
);

public record PagedResult<T>(
    List<T> Items,
    int TotalCount,
    int Page,
    int PageSize,
    int TotalPages
);
