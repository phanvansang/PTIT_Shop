using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PtitShop.Api.Data;
using PtitShop.Api.DTOs;

namespace PtitShop.Api.Controllers;

[Authorize(Roles = "Admin")]
[ApiController]
[Route("api/[controller]")]
public class AdminController : ControllerBase
{
    private readonly AppDbContext _db;

    public AdminController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var totalProducts = await _db.Products.CountAsync();
        var activeProducts = await _db.Products.CountAsync(p => p.IsActive);
        var lowStockProducts = await _db.Products.CountAsync(p => p.IsActive && p.StockQuantity < 10);
        var totalCategories = await _db.Categories.CountAsync();
        var totalBrands = await _db.Brands.CountAsync();
        var totalUsers = await _db.Users.CountAsync();
        var totalOrders = await _db.Orders.CountAsync();
        var pendingOrders = await _db.Orders.CountAsync(o => o.Status == "Pending");
        var totalRevenue = await _db.Orders
            .Where(o => o.Status != "Cancelled")
            .SumAsync(o => (decimal?)o.TotalAmount) ?? 0m;

        var categoryBreakdown = await _db.Categories
            .AsNoTracking()
            .Select(c => new
            {
                c.Id,
                c.Name,
                c.Icon,
                ProductCount = c.Products.Count
            })
            .OrderByDescending(x => x.ProductCount)
            .Take(10)
            .ToListAsync();

        var topSelling = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .OrderByDescending(p => p.SoldUnits)
            .Take(8)
            .Select(p => new
            {
                p.Id,
                p.Name,
                CategoryName = p.Category.Name,
                p.Price,
                p.SoldUnits,
                p.Score,
                p.StockQuantity
            })
            .ToListAsync();

        return Ok(new
        {
            totalProducts,
            activeProducts,
            lowStockProducts,
            totalCategories,
            totalBrands,
            totalUsers,
            totalOrders,
            pendingOrders,
            totalRevenue,
            categoryBreakdown,
            topSelling
        });
    }

    [HttpGet("users")]
    public async Task<ActionResult<List<UserDto>>> GetUsers()
    {
        var users = await _db.Users
            .AsNoTracking()
            .OrderByDescending(u => u.CreatedAt)
            .Select(u => new UserDto(
                u.Id, u.Username, u.Email, u.FullName, u.Phone, u.Address,
                u.Role, u.IsActive, u.CreatedAt))
            .ToListAsync();

        return Ok(users);
    }

    [HttpPatch("users/{id:int}/role")]
    public async Task<ActionResult<UserDto>> UpdateUserRole(int id, [FromBody] UpdateUserRoleRequest req)
    {
        if (req.Role != "Admin" && req.Role != "Customer")
            return BadRequest(new { message = "Vai trò chỉ chấp nhận 'Admin' hoặc 'Customer'." });

        var user = await _db.Users.FindAsync(id);
        if (user is null) return NotFound(new { message = "Không tìm thấy người dùng." });

        user.Role = req.Role;
        user.IsActive = req.IsActive;
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(new UserDto(
            user.Id, user.Username, user.Email, user.FullName, user.Phone, user.Address,
            user.Role, user.IsActive, user.CreatedAt));
    }
}
