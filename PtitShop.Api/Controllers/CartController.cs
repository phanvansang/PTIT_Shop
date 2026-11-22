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
public class CartController : ControllerBase
{
    private readonly AppDbContext _db;

    public CartController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<CartDto>> GetCart()
    {
        var userId = GetUserId();
        var items = await _db.CartItems
            .AsNoTracking()
            .Include(c => c.Product)
                .ThenInclude(p => p.Category)
            .Where(c => c.UserId == userId)
            .OrderByDescending(c => c.UpdatedAt)
            .Select(c => new CartItemDto(
                c.Id,
                c.ProductId,
                c.Product.Name,
                c.Product.Sku,
                c.Product.Category.Icon ?? "🏠",
                c.Product.Price,
                c.Quantity,
                c.Product.Price * c.Quantity,
                c.Product.StockQuantity,
                c.Product.ImageUrl))
            .ToListAsync();

        return Ok(new CartDto(
            items,
            items.Sum(i => i.Quantity),
            items.Sum(i => i.Subtotal)));
    }

    [HttpPost("items")]
    public async Task<ActionResult<CartDto>> AddItem([FromBody] AddToCartRequest req)
    {
        var product = await _db.Products.FirstOrDefaultAsync(p => p.Id == req.ProductId && p.IsActive);
        if (product is null)
            return NotFound(new { message = "Sản phẩm không tồn tại hoặc đã ngừng kinh doanh." });

        var userId = GetUserId();
        var existing = await _db.CartItems
            .FirstOrDefaultAsync(c => c.UserId == userId && c.ProductId == req.ProductId);

        var newQty = (existing?.Quantity ?? 0) + req.Quantity;
        if (newQty > product.StockQuantity)
            return BadRequest(new { message = $"Chỉ còn {product.StockQuantity} sản phẩm trong kho." });

        if (existing is null)
        {
            _db.CartItems.Add(new CartItem
            {
                UserId = userId,
                ProductId = req.ProductId,
                Quantity = req.Quantity
            });
        }
        else
        {
            existing.Quantity = newQty;
            existing.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();
        return await GetCart();
    }

    [HttpPut("items/{id:int}")]
    public async Task<ActionResult<CartDto>> UpdateItem(int id, [FromBody] UpdateCartItemRequest req)
    {
        var userId = GetUserId();
        var item = await _db.CartItems
            .Include(c => c.Product)
            .FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId);

        if (item is null)
            return NotFound(new { message = "Không tìm thấy sản phẩm trong giỏ." });

        if (req.Quantity > item.Product.StockQuantity)
            return BadRequest(new { message = $"Chỉ còn {item.Product.StockQuantity} sản phẩm trong kho." });

        item.Quantity = req.Quantity;
        item.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return await GetCart();
    }

    [HttpDelete("items/{id:int}")]
    public async Task<ActionResult<CartDto>> RemoveItem(int id)
    {
        var userId = GetUserId();
        var item = await _db.CartItems.FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId);
        if (item is null) return NotFound();

        _db.CartItems.Remove(item);
        await _db.SaveChangesAsync();
        return await GetCart();
    }

    [HttpDelete]
    public async Task<IActionResult> ClearCart()
    {
        var userId = GetUserId();
        var items = await _db.CartItems.Where(c => c.UserId == userId).ToListAsync();
        _db.CartItems.RemoveRange(items);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Đã xóa toàn bộ giỏ hàng." });
    }

    private int GetUserId() => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
