using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace PtitShop.Api.Entities;

[Table("Gd_ProductScoreMetrics")]
public class ProductScoreMetric
{
    [Key]
    public int Id { get; set; }

    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;

    [Required, MaxLength(120)]
    public string Label { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Value { get; set; } = string.Empty;

    public int DisplayOrder { get; set; }
}
