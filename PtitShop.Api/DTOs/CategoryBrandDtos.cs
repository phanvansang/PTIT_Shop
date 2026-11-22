using System.ComponentModel.DataAnnotations;

namespace PtitShop.Api.DTOs;

public record CategoryDto(
    int Id,
    string Name,
    string Slug,
    string? BoardId,
    string? Description,
    string? Icon,
    int DisplayOrder,
    bool IsActive,
    int ProductCount
);

public record UpsertCategoryRequest(
    [Required, MaxLength(120)] string Name,
    string? Description,
    string? Icon,
    int DisplayOrder = 0,
    bool IsActive = true
);

public record BrandDto(
    int Id,
    string Name,
    string Slug,
    string? LogoUrl,
    string? Description,
    bool IsActive,
    int ProductCount
);

public record UpsertBrandRequest(
    [Required, MaxLength(100)] string Name,
    string? LogoUrl,
    string? Description,
    bool IsActive = true
);
