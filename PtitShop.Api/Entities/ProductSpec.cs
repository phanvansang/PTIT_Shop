using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace PtitShop.Api.Entities;

[Table("Gd_ProductSpecs")]
public class ProductSpec
{
    [Key]
    public int Id { get; set; }

    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;

    [Required, MaxLength(120)]
    public string SectionName { get; set; } = "Thông số kỹ thuật";

    [Required, MaxLength(200)]
    public string FieldName { get; set; } = string.Empty;

    [Required, MaxLength(1000)]
    public string Value { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? Unit { get; set; }

    public int DisplayOrder { get; set; }
}
