using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PtitShop.Api.Data;
using PtitShop.Api.DTOs;
using PtitShop.Api.Entities;
using PtitShop.Api.Services;

namespace PtitShop.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CategoriesController : ControllerBase
{
    private readonly AppDbContext _db;

    public CategoriesController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<List<CategoryDto>>> GetAll([FromQuery] bool includeInactive = false)
    {
        var query = _db.Categories.AsNoTracking().AsQueryable();
        if (!includeInactive || !User.IsInRole("Admin"))
            query = query.Where(c => c.IsActive);

        var list = await query
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Name)
            .Select(c => new CategoryDto(
                c.Id, c.Name, c.Slug, c.BoardId, c.Description,
                c.Icon ?? "🏠", c.DisplayOrder, c.IsActive,
                c.Products.Count(p => p.IsActive)))
            .ToListAsync();

        return Ok(list);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CategoryDto>> GetById(int id)
    {
        var c = await _db.Categories.AsNoTracking()
            .Where(x => x.Id == id)
            .Select(x => new CategoryDto(
                x.Id, x.Name, x.Slug, x.BoardId, x.Description,
                x.Icon ?? "🏠", x.DisplayOrder, x.IsActive,
                x.Products.Count(p => p.IsActive)))
            .FirstOrDefaultAsync();

        return c is null ? NotFound(new { message = "Không tìm thấy danh mục." }) : Ok(c);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<CategoryDto>> Create([FromBody] UpsertCategoryRequest req)
    {
        var slug = SlugHelper.ToSlug(req.Name);
        if (await _db.Categories.AnyAsync(c => c.Slug == slug))
            return Conflict(new { message = "Danh mục này đã tồn tại." });

        var cat = new Category
        {
            Name = req.Name.Trim(),
            Slug = slug,
            Description = req.Description?.Trim(),
            Icon = string.IsNullOrWhiteSpace(req.Icon) ? SlugHelper.GetCategoryIcon(req.Name) : req.Icon.Trim(),
            DisplayOrder = req.DisplayOrder,
            IsActive = req.IsActive
        };

        _db.Categories.Add(cat);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = cat.Id },
            new CategoryDto(cat.Id, cat.Name, cat.Slug, cat.BoardId, cat.Description, cat.Icon, cat.DisplayOrder, cat.IsActive, 0));
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<CategoryDto>> Update(int id, [FromBody] UpsertCategoryRequest req)
    {
        var cat = await _db.Categories.FindAsync(id);
        if (cat is null) return NotFound(new { message = "Không tìm thấy danh mục." });

        var slug = SlugHelper.ToSlug(req.Name);
        if (await _db.Categories.AnyAsync(c => c.Slug == slug && c.Id != id))
            return Conflict(new { message = "Tên danh mục bị trùng." });

        cat.Name = req.Name.Trim();
        cat.Slug = slug;
        cat.Description = req.Description?.Trim();
        if (!string.IsNullOrWhiteSpace(req.Icon)) cat.Icon = req.Icon.Trim();
        cat.DisplayOrder = req.DisplayOrder;
        cat.IsActive = req.IsActive;

        await _db.SaveChangesAsync();
        var count = await _db.Products.CountAsync(p => p.CategoryId == id && p.IsActive);

        return Ok(new CategoryDto(cat.Id, cat.Name, cat.Slug, cat.BoardId, cat.Description, cat.Icon, cat.DisplayOrder, cat.IsActive, count));
    }

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var cat = await _db.Categories.FindAsync(id);
        if (cat is null) return NotFound(new { message = "Không tìm thấy danh mục." });

        if (await _db.Products.AnyAsync(p => p.CategoryId == id))
            return BadRequest(new { message = "Không thể xóa danh mục đang có sản phẩm." });

        _db.Categories.Remove(cat);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Đã xóa danh mục thành công." });
    }
}
