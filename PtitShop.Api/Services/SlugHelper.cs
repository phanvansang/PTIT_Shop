using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace PtitShop.Api.Services;

public static class SlugHelper
{
    private static readonly string[] KnownBrands =
    [
        "Samsung", "LG", "Panasonic", "Daikin", "Electrolux", "Toshiba", "Sharp", "Casper",
        "Sony", "TCL", "Xiaomi", "Philips", "Sunhouse", "Kangaroo", "Karofi", "Aqua", "Midea",
        "Gree", "Funiki", "Nagakawa", "Comfee", "Beko", "Bosch", "Hafele", "Teka", "Mallorca",
        "Bluestone", "Elmich", "Cuckoo", "Tiger", "Zojirushi", "Lock&Lock", "Bear", "Tefal",
        "Dyson", "Dreame", "Roborock", "Ecovacs", "Deerma", "Hitachi", "Mitsubishi", "Hisense",
        "Coocaa", "Asus", "Acer", "Dell", "HP", "Lenovo", "Apple", "MSI", "Gigabyte", "ViewSonic",
        "BenQ", "JBL", "Harman Kardon", "Marshall", "Bose", "Anker", "Ezviz", "Imou", "TP-Link",
        "Ariston", "Ferroli", "Rossi", "Chef's", "Goldsun", "Kangaroo", "Hawonkoo", "Kalite",
        "Unie", "Rapido", "Kuchen", "Senko", "Asia", "Lifan", "Mutosi", "AO Smith", "Coway",
        "Levoit", "Boneco", "Rinnai", "Paloma", "Sakura", "Cata", "Faster", "Canzy"
    ];

    private static readonly HashSet<string> GenericWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "Bếp", "Bình", "Bộ", "Camera", "Khóa", "Laptop", "Loa", "Màn", "Máy", "Nồi",
        "Quạt", "Robot", "Tivi", "Tủ", "Điều", "Điện", "Bóng", "Smart", "Android", "Google",
        "Inverter", "Mini", "Đèn", "Nước", "Hút", "Lọc"
    };

    public static string ToSlug(string input)
    {
        if (string.IsNullOrWhiteSpace(input)) return Guid.NewGuid().ToString("N")[..8];

        var normalized = input.Replace('đ', 'd').Replace('Đ', 'D').Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var c in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                sb.Append(c);
        }

        var clean = sb.ToString().Normalize(NormalizationForm.FormC).ToLowerInvariant();
        clean = Regex.Replace(clean, @"[^a-z0-9\s-]", "");
        clean = Regex.Replace(clean, @"\s+", "-").Trim('-');
        clean = Regex.Replace(clean, @"-+", "-");
        return string.IsNullOrWhiteSpace(clean) ? Guid.NewGuid().ToString("N")[..8] : clean;
    }

    public static string ResolveBrandName(string? publishedBrand, string productName)
    {
        if (!string.IsNullOrWhiteSpace(publishedBrand) && !GenericWords.Contains(publishedBrand.Trim()))
        {
            return publishedBrand.Trim();
        }

        foreach (var brand in KnownBrands)
        {
            if (Regex.IsMatch(productName, $@"\b{Regex.Escape(brand)}\b", RegexOptions.IgnoreCase))
            {
                return brand;
            }
        }

        return "Gia Dụng Khác";
    }

    public static string GetCategoryIcon(string categoryName)
    {
        var lower = categoryName.ToLowerInvariant();
        if (lower.Contains("tivi")) return "📺";
        if (lower.Contains("tủ lạnh")) return "🧊";
        if (lower.Contains("nồi cơm")) return "🍚";
        if (lower.Contains("nồi chiên")) return "🍟";
        if (lower.Contains("bếp")) return "🔥";
        if (lower.Contains("máy giặt")) return "🧺";
        if (lower.Contains("máy sấy")) return "💨";
        if (lower.Contains("điều hòa")) return "❄️";
        if (lower.Contains("quạt")) return "🌀";
        if (lower.Contains("lọc nước")) return "💧";
        if (lower.Contains("lọc không khí")) return "🍃";
        if (lower.Contains("robot") || lower.Contains("hút bụi")) return "🤖";
        if (lower.Contains("rửa bát")) return "🍽️";
        if (lower.Contains("nước nóng") || lower.Contains("nóng lạnh")) return "🚿";
        if (lower.Contains("màn hình")) return "🖥️";
        if (lower.Contains("laptop")) return "💻";
        if (lower.Contains("điện thoại")) return "📱";
        if (lower.Contains("máy tính bảng")) return "📲";
        if (lower.Contains("loa")) return "🔊";
        if (lower.Contains("camera")) return "📷";
        if (lower.Contains("bóng đèn")) return "💡";
        if (lower.Contains("khóa cửa")) return "🔐";
        return "🏠";
    }
}
