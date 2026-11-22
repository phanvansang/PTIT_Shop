using System.ComponentModel.DataAnnotations;

namespace PtitShop.Api.DTOs;

public record RegisterRequest(
    [Required, MinLength(3), MaxLength(50)] string Username,
    [Required, EmailAddress, MaxLength(120)] string Email,
    [Required, MinLength(6), MaxLength(100)] string Password,
    [Required, MaxLength(120)] string FullName,
    [MaxLength(20)] string? Phone,
    [MaxLength(300)] string? Address
);

public record LoginRequest(
    [Required] string UsernameOrEmail,
    [Required] string Password
);

public record UpdateProfileRequest(
    [Required, MaxLength(120)] string FullName,
    [MaxLength(20)] string? Phone,
    [MaxLength(300)] string? Address
);

public record ChangePasswordRequest(
    [Required] string CurrentPassword,
    [Required, MinLength(6)] string NewPassword
);

public record UserDto(
    int Id,
    string Username,
    string Email,
    string FullName,
    string? Phone,
    string? Address,
    string Role,
    bool IsActive,
    DateTime CreatedAt
);

public record AuthResponse(
    string Token,
    UserDto User
);

public record UpdateUserRoleRequest(
    [Required] string Role,
    bool IsActive
);
