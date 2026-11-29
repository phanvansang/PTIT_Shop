# ERD PTIT Shop

```mermaid
erDiagram
    USERS ||--o{ CART_ITEMS : owns
    USERS ||--o{ ORDERS : places
    USERS ||--o{ PRODUCT_REVIEWS : writes
    CATEGORIES ||--o{ PRODUCTS : contains
    BRANDS o|--o{ PRODUCTS : supplies
    PRODUCTS ||--o{ PRODUCT_IMAGES : has
    PRODUCTS ||--o{ PRODUCT_SPECS : describes
    PRODUCTS ||--o{ PRODUCT_SCORE_METRICS : scores
    PRODUCTS ||--o{ PRODUCT_REVIEWS : receives
    PRODUCTS ||--o{ CART_ITEMS : selected
    PRODUCTS ||--o{ ORDER_ITEMS : ordered
    ORDERS ||--o{ ORDER_ITEMS : contains

    USERS {
        int Id PK
        string Username UK
        string Email UK
        string PasswordHash
        string FullName
        string Phone
        string Address
        string Role
        boolean IsActive
    }
    CATEGORIES {
        int Id PK
        string Name
        string Slug UK
        string BoardId
        string Icon
        boolean IsActive
    }
    BRANDS {
        int Id PK
        string Name UK
        string Slug UK
        string Description
        boolean IsActive
    }
    PRODUCTS {
        int Id PK
        string Sku UK
        string Name
        string Slug
        int CategoryId FK
        int BrandId FK
        decimal Price
        decimal OriginalPrice
        int StockQuantity
        int SoldUnits
        double Score
        double PpScore
        int Rank
        string ImageUrl
        string Description
        boolean IsActive
        boolean IsFeatured
    }
    PRODUCT_IMAGES {
        int Id PK
        int ProductId FK
        string Url
        string SourceUrl
        string FileName
        string ContentType
        int Width
        int Height
        int DisplayOrder
    }
    PRODUCT_SPECS {
        int Id PK
        int ProductId FK
        string SectionName
        string FieldName
        string Value
        string Unit
        int DisplayOrder
    }
    PRODUCT_SCORE_METRICS {
        int Id PK
        int ProductId FK
        string Label
        string Value
        int DisplayOrder
    }
    PRODUCT_REVIEWS {
        int Id PK
        int ProductId FK
        int UserId FK
        int Rating
        string Comment
        datetime CreatedAt
    }
    CART_ITEMS {
        int Id PK
        int UserId FK
        int ProductId FK
        int Quantity
    }
    ORDERS {
        int Id PK
        int UserId FK
        string OrderCode UK
        decimal TotalAmount
        string Status
        string ShippingAddress
        datetime CreatedAt
    }
    ORDER_ITEMS {
        int Id PK
        int OrderId FK
        int ProductId FK
        int Quantity
        decimal UnitPrice
        decimal Subtotal
    }
```

## Ghi chú

- `ProductImages` là bảng gallery được tạo từ mảng `images` trong `data.json`; mỗi sản phẩm có thể có nhiều ảnh theo `DisplayOrder`.
- `BrandId` có thể rỗng; khi xóa thương hiệu, sản phẩm vẫn được giữ và `BrandId` chuyển thành `NULL`.
- Các bảng thông số, ảnh, metrics, đánh giá, giỏ hàng và dòng đơn hàng liên kết với `Products` theo cascade delete, ngoại trừ quan hệ `OrderItems -> Products` dùng restrict để bảo toàn lịch sử đơn.
- `Orders -> Users` dùng restrict để không xóa người dùng đã phát sinh đơn hàng.
