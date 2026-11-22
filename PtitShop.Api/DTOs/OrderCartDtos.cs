using System.ComponentModel.DataAnnotations;

namespace PtitShop.Api.DTOs;

public record AddToCartRequest(
    [Required] int ProductId,
    [Range(1, 999)] int Quantity = 1
);

public record UpdateCartItemRequest(
    [Range(1, 999)] int Quantity
);

public record CartItemDto(
    int Id,
    int ProductId,
    string ProductName,
    string ProductSku,
    string CategoryIcon,
    decimal UnitPrice,
    int Quantity,
    decimal Subtotal,
    int StockQuantity,
    string? ImageUrl
);

public record CartDto(
    List<CartItemDto> Items,
    int TotalItems,
    decimal TotalAmount
);

public record CreateOrderRequest(
    [Required, MaxLength(120)] string CustomerName,
    [Required, MaxLength(20)] string CustomerPhone,
    [Required, MaxLength(400)] string ShippingAddress,
    [MaxLength(500)] string? Note,
    [MaxLength(30)] string PaymentMethod = "COD"
);

public record UpdateOrderStatusRequest(
    [Required] string Status
);

public record OrderItemDto(
    int Id,
    int ProductId,
    string ProductName,
    string ProductSku,
    decimal UnitPrice,
    int Quantity,
    decimal Subtotal
);

public record OrderDto(
    int Id,
    string OrderCode,
    int UserId,
    string CustomerName,
    string CustomerPhone,
    string ShippingAddress,
    string? Note,
    decimal TotalAmount,
    string Status,
    string PaymentMethod,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    List<OrderItemDto> Items
);
