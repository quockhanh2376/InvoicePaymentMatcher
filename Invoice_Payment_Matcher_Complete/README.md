# Invoice Payment Matcher

🧾 Công cụ tìm tổ hợp các hóa đơn có tổng bằng số tiền thanh toán (part payment).

## 📋 Mô tả

Khi khách hàng thanh toán một phần (part payment), công cụ này giúp bạn tìm ra các hóa đơn nào được thanh toán bằng cách tìm tất cả các tổ hợp hóa đơn có tổng bằng số tiền nhận được.

**Ví dụ:**
- Hóa đơn: [100, 200, 150, 300, 250] AUD
- Payment: 350 AUD
- Kết quả: 
  - Tổ hợp 1: Invoice 1 + Invoice 5 = 100 + 250 = 350 AUD
  - Tổ hợp 2: Invoice 2 + Invoice 3 = 200 + 150 = 350 AUD

## 🚀 Cài đặt

### Yêu cầu hệ thống
- Python 3.8 trở lên
- Tkinter (có sẵn trong Python)

### Các bước cài đặt

1. Clone hoặc tải project về máy:
   ```bash
   cd E:\Invoice_project
   ```

2. Tạo virtual environment (khuyến nghị):
   ```bash
   python -m venv venv
   ```

3. Kích hoạt virtual environment:

   **Windows (Command Prompt):**
   ```cmd
   venv\Scripts\activate.bat
   ```

   **Windows (PowerShell):**
   ```powershell
   venv\Scripts\Activate.ps1
   ```

4. Không cần cài thêm thư viện (Tkinter có sẵn)

## 📖 Sử dụng

### Phiên bản GUI (Khuyến nghị)

```bash
python invoice_matcher_gui.py
```

**Tính năng:**
- ✅ Giao diện đồ họa thân thiện, dễ sử dụng
- ✅ Thêm/xóa hóa đơn dễ dàng
- ✅ Hiển thị tổng tất cả hóa đơn
- ✅ Tìm kiếm tức thời với nút bấm
- ✅ Hiển thị kết quả chi tiết, định dạng đẹp
- ✅ Lưu dữ liệu vào JSON
- ✅ Xuất kết quả ra file text

**Hướng dẫn sử dụng GUI:**
1. Nhập số tiền hóa đơn vào ô "Số tiền hóa đơn"
2. Click "Thêm" hoặc nhấn Enter
3. Lặp lại cho tất cả hóa đơn
4. Nhập số tiền payment vào ô "Payment"
5. Click "TÌM KIẾM TỔ HỢP"
6. Xem kết quả ở panel bên phải

### Phiên bản Console

```bash
python invoice_payment_matcher.py
```

**Tính năng:**
- ✅ Giao diện dòng lệnh đơn giản
- ✅ Nhập dữ liệu từ bàn phím
- ✅ Hiển thị kết quả trực tiếp
- ✅ Phù hợp cho automation/scripting

## 📁 Cấu trúc Project

```
Invoice_project/
├── venv/                          # Virtual environment (tự tạo)
├── invoice_matcher_gui.py         # Phiên bản GUI
├── invoice_payment_matcher.py     # Phiên bản console
├── README.md                      # File này
├── requirements.txt               # Dependencies (rỗng)
├── .gitignore                     # Git ignore file
├── setup_project.ps1              # PowerShell setup script
├── setup_project.bat              # Batch setup script
└── SETUP_INSTRUCTIONS.txt         # Hướng dẫn setup chi tiết
```

## 🔧 Cách hoạt động

Chương trình sử dụng thuật toán **Subset Sum Problem** với `itertools.combinations`:

1. Thử tất cả các tổ hợp có thể từ 1 đến N hóa đơn
2. Với mỗi tổ hợp, tính tổng
3. So sánh tổng với payment (trong phạm vi sai số 0.01)
4. Lưu lại các tổ hợp phù hợp
5. Hiển thị tất cả kết quả tìm được

**Độ phức tạp:** O(2^n) - phù hợp với số lượng hóa đơn < 20

## 💡 Tips & Tricks

### Xử lý số thập phân
Chương trình hỗ trợ số thập phân với sai số cho phép 0.01 (1 cent):
```python
invoices = [123.45, 200.50, 150.00]
payment = 323.95  # Sẽ tìm thấy: 123.45 + 200.50
```

### Nhiều kết quả
Nếu có nhiều tổ hợp phù hợp, chương trình sẽ hiển thị tất cả.

### Không tìm thấy kết quả
Kiểm tra:
- Số tiền payment có chính xác không?
- Có hóa đơn nào bị nhập sai không?
- Khách hàng có thể thanh toán sai số tiền

## 🛠️ Tùy chỉnh

### Thay đổi đơn vị tiền tệ
Trong file `invoice_payment_matcher.py`:
```python
print_results(invoices, payment, solutions, currency="VND")
```

### Thay đổi sai số cho phép
```python
solutions = find_invoice_combinations(invoices, payment, tolerance=1.0)
```

## 🐛 Troubleshooting

### Lỗi: "tkinter not found"
- Tkinter có sẵn trong Python từ python.org
- Nếu dùng Linux: `sudo apt-get install python3-tk`

### Lỗi PowerShell execution policy
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

### Chương trình chạy chậm
- Giảm số lượng hóa đơn (tối đa nên < 20 invoices)
- Với > 20 invoices, cần thuật toán tối ưu hơn

## 📝 License

MIT License - Free to use and modify

## 👤 Author

**IT Support Team**
- Version: 1.0
- Date: January 2026
- Contact: IT Support Team Lead

## 🙏 Acknowledgments

- Python itertools documentation
- Tkinter GUI framework
- Subset Sum Problem algorithms

---

**Lưu ý:** Chương trình này được thiết kế cho môi trường Windows. Có thể chạy trên Mac/Linux nhưng cần điều chỉnh đường dẫn.
