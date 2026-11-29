using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace PtitShop.Api.Entities;

[Table("Gd_Products")]
public class Product
{
    [Key]
    public int Id { get; set; }

    [Required, MaxLength(200)]
    public string Sku { get; set; } = string.Empty;

    [Required, MaxLength(300)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(220)]
    public string Slug { get; set; } = string.Empty;

    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;

    public int? BrandId { get; set; }
    public Brand? Brand { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal Price { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal? OriginalPrice { get; set; }

    [MaxLength(30)]
    public string Currency { get; set; } = "VND";

    [MaxLength(30)]
    public string? PriceMillionDisplay { get; set; }

    public int StockQuantity { get; set; } = 50;

    public int SoldUnits { get; set; }

    [MaxLength(50)]
    public string? SoldDisplay { get; set; }

    public double? Score { get; set; }
    public double? PpScore { get; set; }
    public int? Rank { get; set; }

    [MaxLength(100)]
    public string? BoardId { get; set; }

    [MaxLength(100)]
    public string? Retailer { get; set; }

    [MaxLength(500)]
    public string? RetailerUrl { get; set; }

    [MaxLength(500)]
    public string? SourceUrl { get; set; }

    [MaxLength(500)]
    public string? ImageUrl { get; set; }

    [MaxLength(2000)]
    public string? Description { get; set; }

    public bool IsActive { get; set; } = true;
    public bool IsFeatured { get; set; }

    [MaxLength(30)]
    public string? CheckedOn { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<ProductSpec> Specs { get; set; } = new List<ProductSpec>();
    public ICollection<ProductImage> Images { get; set; } = new List<ProductImage>();
    public ICollection<ProductScoreMetric> ScoreMetrics { get; set; } = new List<ProductScoreMetric>();
    public ICollection<ProductReview> Reviews { get; set; } = new List<ProductReview>();
}
