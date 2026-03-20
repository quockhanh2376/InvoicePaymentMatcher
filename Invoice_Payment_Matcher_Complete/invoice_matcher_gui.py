"""
INVOICE PAYMENT MATCHING TOOL - GUI VERSION
Giao diện đồ họa để tìm tổ hợp hóa đơn khớp với payment

Author: IT Support Team
Date: January 2026
Requirements: Python 3.8+ (Tkinter built-in)
"""

import tkinter as tk
from tkinter import ttk, messagebox, scrolledtext, filedialog
from itertools import combinations
import json
from datetime import datetime

class InvoiceMatcherGUI:
    def __init__(self, root):
        self.root = root
        self.root.title("Invoice Payment Matcher v1.1 - Công cụ tìm hóa đơn")
        self.root.geometry("1000x800")
        self.root.configure(bg="#f4f7f6")

        # Main data storage
        self.invoices = []

        # Build the Interface
        self.create_widgets()

    def create_widgets(self):
        """Create the GUI layout"""
        # ========== HEADER ==========
        header_frame = tk.Frame(self.root, bg="#2c3e50", height=70)
        header_frame.pack(fill=tk.X)
        header_frame.pack_propagate(False)

        title_label = tk.Label(
            header_frame, 
            text="💰 INVOICE PAYMENT MATCHER",
            font=("Segoe UI", 18, "bold"),
            fg="white",
            bg="#2c3e50"
        )
        title_label.pack(pady=15)

        # ========== MAIN CONTAINER ==========
        main_container = tk.Frame(self.root, bg="#f4f7f6")
        main_container.pack(fill=tk.BOTH, expand=True, padx=20, pady=10)

        # --- LEFT PANEL (Inputs & Settings) ---
        left_panel = tk.LabelFrame(
            main_container, text=" 📋 Nhập dữ liệu hóa đơn ",
            font=("Segoe UI", 11, "bold"), bg="#f4f7f6", fg="#34495e"
        )
        left_panel.pack(side=tk.LEFT, fill=tk.BOTH, expand=True, padx=(0, 10))

        # 1. Invoice Entry Row
        input_frame = tk.Frame(left_panel, bg="#f4f7f6")
        input_frame.pack(fill=tk.X, padx=10, pady=10)

        tk.Label(input_frame, text="Số tiền:", bg="#f4f7f6", font=("Segoe UI", 10)).pack(side=tk.LEFT)
        self.invoice_entry = tk.Entry(input_frame, font=("Arial", 11), width=15)
        self.invoice_entry.pack(side=tk.LEFT, padx=5)
        self.invoice_entry.focus()
        self.invoice_entry.bind('<Return>', lambda e: self.add_invoice())

        add_btn = tk.Button(
            input_frame, text="➕ Thêm", command=self.add_invoice,
            bg="#27ae60", fg="white", relief=tk.FLAT, padx=15, cursor="hand2", font=("Segoe UI", 9, "bold")
        )
        add_btn.pack(side=tk.LEFT)

        # 2. Listbox to show added invoices
        list_frame = tk.Frame(left_panel, bg="#f4f7f6")
        list_frame.pack(fill=tk.BOTH, expand=True, padx=10, pady=5)

        self.invoice_listbox = tk.Listbox(
            list_frame, font=("Consolas", 10), selectmode=tk.SINGLE, height=12,
            bg="white", relief=tk.SOLID, borderwidth=1
        )
        self.invoice_listbox.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)

        list_scroll = tk.Scrollbar(list_frame, command=self.invoice_listbox.yview)
        list_scroll.pack(side=tk.RIGHT, fill=tk.Y)
        self.invoice_listbox.config(yscrollcommand=list_scroll.set)

        # 3. Control Buttons for Listbox
        ctl_btn_frame = tk.Frame(left_panel, bg="#f4f7f6")
        ctl_btn_frame.pack(fill=tk.X, padx=10, pady=5)

        tk.Button(ctl_btn_frame, text="🗑️ Xóa dòng chọn", command=self.delete_invoice, bg="#e74c3c", fg="white", relief=tk.FLAT, font=("Segoe UI", 8)).pack(side=tk.LEFT, padx=2)
        tk.Button(ctl_btn_frame, text="🔄 Reset tất cả", command=self.clear_all, bg="#95a5a6", fg="white", relief=tk.FLAT, font=("Segoe UI", 8)).pack(side=tk.LEFT, padx=2)
        tk.Button(ctl_btn_frame, text="💾 Lưu file JSON", command=self.save_data, bg="#8e44ad", fg="white", relief=tk.FLAT, font=("Segoe UI", 8)).pack(side=tk.LEFT, padx=2)

        # 4. Payment Entry Section (Highlight)
        pay_frame = tk.Frame(left_panel, bg="#ecf0f1", bd=1, relief=tk.SOLID)
        pay_frame.pack(fill=tk.X, padx=10, pady=15)
        
        tk.Label(pay_frame, text="SỐ TIỀN THANH TOÁN (PAYMENT NEEDED):", font=("Segoe UI", 9, "bold"), bg="#ecf0f1", fg="#2980b9").pack(pady=(5,0))
        self.payment_entry = tk.Entry(pay_frame, font=("Arial", 14, "bold"), justify='center', fg="#c0392b")
        self.payment_entry.pack(fill=tk.X, padx=20, pady=10)
        self.payment_entry.bind('<Return>', lambda e: self.find_combinations())

        # 5. Big Search Button
        search_btn = tk.Button(
            left_panel, text="🔍 TÌM KIẾM TỔ HỢP KHỚP", command=self.find_combinations,
            bg="#3498db", fg="white", font=("Segoe UI", 12, "bold"), height=2, cursor="hand2", relief=tk.RAISED
        )
        search_btn.pack(fill=tk.X, padx=10, pady=10)

        # --- RIGHT PANEL (Results Display) ---
        right_panel = tk.LabelFrame(
            main_container, text=" ✅ Kết quả đối soát ",
            font=("Segoe UI", 11, "bold"), bg="#f4f7f6", fg="#2c3e50"
        )
        right_panel.pack(side=tk.RIGHT, fill=tk.BOTH, expand=True, padx=(10, 0))

        self.results_text = scrolledtext.ScrolledText(
            right_panel, font=("Consolas", 10), bg="white", padx=10, pady=10, state=tk.DISABLED
        )
        self.results_text.pack(fill=tk.BOTH, expand=True, padx=10, pady=10)

        # 6. Export Results Button
        export_btn = tk.Button(
            right_panel, text="📄 Xuất kết quả sang File (.txt)", command=self.export_results,
            bg="#16a085", fg="white", font=("Segoe UI", 9, "bold"), relief=tk.FLAT, pady=8
        )
        export_btn.pack(fill=tk.X, padx=10, pady=10)

        # ========== FOOTER ==========
        footer = tk.Label(self.root, text="© 2026 IT Support Team | Version 1.1", bg="#f4f7f6", fg="#95a5a6", font=("Segoe UI", 8))
        footer.pack(side=tk.BOTTOM, pady=5)

    # ========== LOGIC FUNCTIONS ==========

    def add_invoice(self):
        """Add number from entry to the listbox"""
        try:
            raw_val = self.invoice_entry.get().replace(',', '').strip()
            if not raw_val: return
            
            val = float(raw_val)
            if val <= 0:
                messagebox.showwarning("Lỗi", "Số tiền phải lớn hơn 0")
                return

            self.invoices.append(val)
            self.update_listbox()
            self.invoice_entry.delete(0, tk.END)
            self.invoice_entry.focus()
        except ValueError:
            messagebox.showerror("Lỗi", "Vui lòng chỉ nhập số (ví dụ: 1500.50)")

    def delete_invoice(self):
        """Remove selected invoice from list"""
        selection = self.invoice_listbox.curselection()
        if selection:
            idx = selection[0]
            # Check if selected row is not the "Total" row
            if idx < len(self.invoices):
                del self.invoices[idx]
                self.update_listbox()
        else:
            messagebox.showwarning("Chú ý", "Hãy chọn một dòng hóa đơn để xóa")

    def clear_all(self):
        """Clear the whole list"""
        if self.invoices and messagebox.askyesno("Xác nhận", "Xóa toàn bộ danh sách hóa đơn?"):
            self.invoices = []
            self.update_listbox()
            self.write_to_results("Danh sách đã trống.")

    def update_listbox(self):
        """Refresh the UI listbox showing all invoices"""
        self.invoice_listbox.delete(0, tk.END)
        for i, val in enumerate(self.invoices, 1):
            self.invoice_listbox.insert(tk.END, f" #{i:02d} | {val:15,.2f} AUD")
        
        if self.invoices:
            self.invoice_listbox.insert(tk.END, "-" * 35)
            self.invoice_listbox.insert(tk.END, f" TỔNG CỘNG: {sum(self.invoices):15,.2f} AUD")

    def find_combinations(self):
        """The main search algorithm"""
        if not self.invoices:
            messagebox.showwarning("Thiếu dữ liệu", "Danh sách hóa đơn đang trống.")
            return
        
        try:
            target = float(self.payment_entry.get().replace(',', '').strip())
        except ValueError:
            messagebox.showerror("Lỗi", "Số tiền thanh toán (Payment) không hợp lệ.")
            return

        # Warning for potential slow processing
        if len(self.invoices) > 22:
            if not messagebox.askyesno("Cảnh báo", "Dữ liệu quá lớn (>22 hóa đơn) có thể làm máy bị chậm. Tiếp tục?"):
                return

        self.write_to_results("🔄 Đang tính toán... vui lòng đợi...")
        self.root.update()

        solutions = []
        tolerance = 0.01 # Allow for 0.01 difference due to float precision

        # Find combinations using itertools
        n = len(self.invoices)
        for r in range(1, n + 1):
            for combo_indices in combinations(range(n), r):
                current_sum = sum(self.invoices[i] for i in combo_indices)
                if abs(current_sum - target) <= tolerance:
                    solutions.append({
                        'indices': [i + 1 for i in combo_indices],
                        'values': [self.invoices[i] for i in combo_indices],
                        'total': current_sum
                    })

        self.display_results_formatted(target, solutions)

    def write_to_results(self, text):
        """Safely write text to the result area"""
        self.results_text.config(state=tk.NORMAL)
        self.results_text.delete(1.0, tk.END)
        self.results_text.insert(tk.END, text)
        self.results_text.config(state=tk.DISABLED)

    def display_results_formatted(self, target, solutions):
        """Formats the results nicely in the text area"""
        lines = []
        sep = "=" * 60
        
        lines.append(sep)
        lines.append("           KẾT QUẢ ĐỐI SOÁT HÓA ĐƠN")
        lines.append(f" Thời điểm: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}")
        lines.append(sep)
        lines.append(f" - Tổng số hóa đơn input: {len(self.invoices)}")
        lines.append(f" - Số tiền cần khớp:     {target:,.2f} AUD")
        lines.append(sep + "\n")

        if solutions:
            lines.append(f"✅ TÌM THẤY {len(solutions)} TỔ HỢP PHÙ HỢP:\n")
            for idx, sol in enumerate(solutions, 1):
                lines.append(f"TỔ HỢP #{idx}:")
                lines.append(f" 📋 Hóa đơn số: {', '.join(map(str, sol['indices']))}")
                
                details = " + ".join([f"{v:,.2f}" for v in sol['values']])
                lines.append(f" 💰 Chi tiết:   {details}")
                lines.append(f" ✓ Tổng cộng:  {sol['total']:,.2f} AUD")
                lines.append("-" * 40)
        else:
            lines.append("❌ KHÔNG TÌM THẤY TỔ HỢP NÀO.")
            lines.append("\nGợi ý:")
            lines.append("- Kiểm tra lại các con số đã nhập.")
            lines.append("- Khách hàng có thể đã thanh toán sai số tiền thực tế.")

        self.write_to_results("\n".join(lines))

    def save_data(self):
        """Saves current invoice list to JSON"""
        if not self.invoices: return
        file_path = filedialog.asksaveasfilename(defaultextension=".json", filetypes=[("JSON files", "*.json")])
        if file_path:
            with open(file_path, 'w', encoding='utf-8') as f:
                json.dump({"date": str(datetime.now()), "invoices": self.invoices}, f, indent=4)
            messagebox.showinfo("Thành công", "Đã lưu danh sách vào file JSON.")

    def export_results(self):
        """Exports the text result to a .txt file"""
        content = self.results_text.get(1.0, tk.END).strip()
        if not content or "Đang tính toán" in content:
            messagebox.showwarning("Trống", "Chưa có kết quả để xuất.")
            return
        
        file_path = filedialog.asksaveasfilename(
            defaultextension=".txt", 
            filetypes=[("Text files", "*.txt")],
            initialfile=f"Match_Result_{datetime.now().strftime('%Y%m%d')}.txt"
        )
        if file_path:
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(content)
            messagebox.showinfo("Thành công", "Đã xuất file kết quả.")

if __name__ == "__main__":
    root = tk.Tk()
    app = InvoiceMatcherGUI(root)
    
    # Center Window logic
    root.update_idletasks()
    window_width, window_height = 1000, 800
    screen_width = root.winfo_screenwidth()
    screen_height = root.winfo_screenheight()
    center_x = int(screen_width/2 - window_width/2)
    center_y = int(screen_height/2 - window_height/2)
    root.geometry(f'{window_width}x{window_height}+{center_x}+{center_y}')
    
    root.mainloop()