using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PtitShop.Api.Data;
using PtitShop.Api.DTOs;
using PtitShop.Api.Entities;

namespace PtitShop.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class OrdersController : ControllerBase
{
    private static readonly HashSet<string> ValidStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Pending", "Confirmed", "Shipping", "Delivered", "Cancelled"
    };

    private readonly AppDbContext _db;

    public OrdersController(AppDbContext db)
    {
        _db = db;
    }

    [HttpPost]
    public async Task<ActionResult<OrderDto>> CreateOrder([FromBody] CreateOrderRequest req)
    {
        var userId = GetUserId();
        var cartItems = await _db.CartItems
            .Include(c => c.Product)
            .Where(c => c.UserId == userId)
            .ToListAsync();

        if (cartItems.Count == 0)
            return BadRequest(new { message = "Giỏ hàng đang trống." });

        foreach (var ci in cartItems)
        {
            if (!ci.Product.IsActive)
                return BadRequest(new { message = $"Sản phẩm '{ci.Product.Name}' đã ngừng kinh doanh." });
            if (ci.Quantity > ci.Product.StockQuantity)
                return BadRequest(new { message = $"Sản phẩm '{ci.Product.Name}' chỉ còn {ci.Product.StockQuantity} trong kho." });
        }

        var order = new Order
        {
            OrderCode = $"PTIT-{DateTime.UtcNow:yyyyMMddHHmmss}-{Random.Shared.Next(100, 999)}",
            UserId = userId,
            CustomerName = req.CustomerName.Trim(),
            CustomerPhone = req.CustomerPhone.Trim(),
            ShippingAddress = req.ShippingAddress.Trim(),
            Note = req.Note?.Trim(),
            PaymentMethod = string.IsNullOrWhiteSpace(req.PaymentMethod) ? "COD" : req.PaymentMethod.Trim(),
            Status = "Pending",
            TotalAmount = cartItems.Sum(c => c.Product.Price * c.Quantity)
        };

        foreach (var ci in cartItems)
        {
            order.Items.Add(new OrderItem
            {
                ProductId = ci.ProductId,
                ProductName = ci.Product.Name,
                ProductSku = ci.Product.Sku,
                UnitPrice = ci.Product.Price,
                Quantity = ci.Quantity,
                Subtotal = ci.Product.Price * ci.Quantity
            });

            ci.Product.StockQuantity -= ci.Quantity;
            ci.Product.SoldUnits += ci.Quantity;
        }

        _db.Orders.Add(order);
        _db.CartItems.RemoveRange(cartItems);
        await _db.SaveChangesAsync();

        return Ok(MapOrder(order));
    }

    [HttpGet("my")]
    public async Task<ActionResult<List<OrderDto>>> GetMyOrders()
    {
        var userId = GetUserId();
        var orders = await _db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Where(o => o.UserId == userId)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        return Ok(orders.Select(MapOrder).ToList());
    }

    [Authorize(Roles = "Admin")]
    [HttpGet]
    public async Task<ActionResult<List<OrderDto>>> GetAllOrders([FromQuery] string? status)
    {
        var query = _db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(o => o.Status == status.Trim());

        var orders = await query
            .OrderByDescending(o => o.CreatedAt)
            .Take(200)
            .ToListAsync();

        return Ok(orders.Select(MapOrder).ToList());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<OrderDto>> GetOrderById(int id)
    {
        var order = await _db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == id);

        if (order is null) return NotFound(new { message = "Không tìm thấy đơn hàng." });

        if (!User.IsInRole("Admin") && order.UserId != GetUserId())
            return Forbid();

        return Ok(MapOrder(order));
    }

    [Authorize(Roles = "Admin")]
    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<OrderDto>> UpdateStatus(int id, [FromBody] UpdateOrderStatusRequest req)
    {
        if (!ValidStatuses.Contains(req.Status))
            return BadRequest(new { message = "Trạng thái không hợp lệ. Chỉ chấp nhận: Pending, Confirmed, Shipping, Delivered, Cancelled." });

        var order = await _db.Orders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == id);

        if (order is null) return NotFound(new { message = "Không tìm thấy đơn hàng." });

        order.Status = req.Status;
        order.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(MapOrder(order));
    }

    private int GetUserId() => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    private static OrderDto MapOrder(Order o) => new(
        o.Id, o.OrderCode, o.UserId, o.CustomerName, o.CustomerPhone,
        o.ShippingAddress, o.Note, o.TotalAmount, o.Status, o.PaymentMethod,
        o.CreatedAt, o.UpdatedAt,
        o.Items.Select(i => new OrderItemDto(
            i.Id, i.ProductId, i.ProductName, i.ProductSku, i.UnitPrice, i.Quantity, i.Subtotal)).ToList()
    );
}
