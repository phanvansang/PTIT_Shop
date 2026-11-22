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
public class BrandsController : ControllerBase
{
    private readonly AppDbContext _db;

    public BrandsController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<List<BrandDto>>> GetAll([FromQuery] bool includeInactive = false)
    {
        var query = _db.Brands.AsNoTracking().AsQueryable();
        if (!includeInactive || !User.IsInRole("Admin"))
            query = query.Where(b => b.IsActive);

        var list = await query
            .OrderByDescending(b => b.Products.Count(p => p.IsActive))
            .ThenBy(b => b.Name)
            .Select(b => new BrandDto(
                b.Id, b.Name, b.Slug, b.LogoUrl, b.Description, b.IsActive,
                b.Products.Count(p => p.IsActive)))
            .ToListAsync();

        return Ok(list);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<BrandDto>> Create([FromBody] UpsertBrandRequest req)
    {
        var slug = SlugHelper.ToSlug(req.Name);
        if (await _db.Brands.AnyAsync(b => b.Slug == slug || b.Name == req.Name.Trim()))
            return Conflict(new { message = "Thương hiệu đã tồn tại." });

        var brand = new Brand
        {
            Name = req.Name.Trim(),
            Slug = slug,
            LogoUrl = req.LogoUrl?.Trim(),
            Description = req.Description?.Trim(),
            IsActive = req.IsActive
        };

        _db.Brands.Add(brand);
        await _db.SaveChangesAsync();

        return Ok(new BrandDto(brand.Id, brand.Name, brand.Slug, brand.LogoUrl, brand.Description, brand.IsActive, 0));
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<BrandDto>> Update(int id, [FromBody] UpsertBrandRequest req)
    {
        var brand = await _db.Brands.FindAsync(id);
        if (brand is null) return NotFound(new { message = "Không tìm thấy thương hiệu." });

        brand.Name = req.Name.Trim();
        brand.Slug = SlugHelper.ToSlug(req.Name);
        brand.LogoUrl = req.LogoUrl?.Trim();
        brand.Description = req.Description?.Trim();
        brand.IsActive = req.IsActive;

        await _db.SaveChangesAsync();
        var count = await _db.Products.CountAsync(p => p.BrandId == id && p.IsActive);
        return Ok(new BrandDto(brand.Id, brand.Name, brand.Slug, brand.LogoUrl, brand.Description, brand.IsActive, count));
    }

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var brand = await _db.Brands.FindAsync(id);
        if (brand is null) return NotFound(new { message = "Không tìm thấy thương hiệu." });

        _db.Brands.Remove(brand);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Đã xóa thương hiệu." });
    }
}
