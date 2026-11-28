using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using PtitShop.Api.Data;
using PtitShop.Api.Services;

var frontendRoot = new[]
    {
        Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "..", "PtitShop.Web", "dist")),
        Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "PtitShop.Web", "dist")),
        Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "wwwroot"))
    }
    .FirstOrDefault(path => Directory.Exists(path) && File.Exists(Path.Combine(path, "index.html")));

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");

var serverVersion = ServerVersion.AutoDetect(connectionString);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseMySql(connectionString, serverVersion, mySqlOptions =>
    {
        mySqlOptions.MigrationsHistoryTable("__EFMigrationsHistory_PtitShop");
        mySqlOptions.EnableRetryOnFailure(3);
    }));

builder.Services.AddScoped<JwtTokenService>();
builder.Services.AddScoped<DbSeeder>();

var jwtKey = builder.Configuration["Jwt:Key"]!;
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "PtitShop.Api";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "PtitShop.Client";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey))
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "PTIT Shop — Đồ Gia Dụng API",
        Version = "v1",
        Description = "ASP.NET Core Web API bán đồ gia dụng (Code-First EF Core + MariaDB/MySQL + JWT Auth)"
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Nhập JWT token (chỉ cần dán token, không cần tiền tố Bearer)."
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();
var frontendFileProvider = frontendRoot is null
    ? app.Environment.WebRootFileProvider
    : new PhysicalFileProvider(frontendRoot);

// Auto-apply EF Core migrations & seed Admin + JSON products on startup
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var seeder = scope.ServiceProvider.GetRequiredService<DbSeeder>();
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();

    try
    {
        await db.Database.MigrateAsync();
        await seeder.SeedDefaultUsersAsync();

        var autoSeed = app.Configuration.GetValue<bool>("SeedData:AutoSeedOnStartup", true);
        if (autoSeed)
        {
            var configuredPath = app.Configuration["SeedData:JsonFilePath"] ?? "../data.json";
            var fullPath = Path.GetFullPath(configuredPath, Directory.GetCurrentDirectory());
            if (!File.Exists(fullPath))
                fullPath = Path.GetFullPath(configuredPath, AppContext.BaseDirectory);

            var result = await seeder.ImportFromJsonAsync(fullPath, skipIfProductsExist: true);
            logger.LogInformation("Seed result: {Message}", result.Message);
        }
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Error during database migration or seeding.");
    }
}

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "PTIT Shop API v1");
    c.RoutePrefix = "swagger";
});

app.UseCors("AllowAll");
app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = frontendFileProvider });
app.UseStaticFiles(new StaticFileOptions { FileProvider = frontendFileProvider });

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

if (frontendRoot is not null)
{
    app.MapFallback(async context =>
    {
        if (context.Request.Path.StartsWithSegments("/api") || context.Request.Path.StartsWithSegments("/swagger"))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }

        var indexPath = Path.Combine(frontendRoot, "index.html");
        if (!File.Exists(indexPath))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }

        context.Response.ContentType = "text/html; charset=utf-8";
        await context.Response.SendFileAsync(indexPath);
    });
}

app.Run();
