using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace PtitShop.Api.Entities;

[Table("Gd_ProductImages")]
public class ProductImage
{
    [Key]
    public int Id { get; set; }
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    [Required, MaxLength(500)]
    public string Url { get; set; } = string.Empty;
    [MaxLength(500)]
    public string? SourceUrl { get; set; }
    [MaxLength(255)]
    public string? FileName { get; set; }
    [MaxLength(50)]
    public string? ContentType { get; set; }
    public int? Width { get; set; }
    public int? Height { get; set; }
    public int DisplayOrder { get; set; }
}
