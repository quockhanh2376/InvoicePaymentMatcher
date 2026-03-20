"""
INVOICE PAYMENT MATCHING TOOL - GUI VERSION
Giao diện đồ họa để tìm tổ hợp hóa đơn khớp với payment

Author: IT Support Team
Date: January 2026
"""

import tkinter as tk
from tkinter import ttk, messagebox, scrolledtext, filedialog
from itertools import combinations
import json
from datetime import datetime

class InvoiceMatcherGUI:
    def __init__(self, root):
        self.root = root
        self.root.title("Invoice Payment Matcher - Công cụ đối soát hóa đơn")
        self.root.geometry("1000x800")
        self.root.configure(bg="#f4f7f6")

        # Data
        self.invoices = []

        # UI Construction
        self.create_widgets()

    def create_widgets(self):
        # ========== HEADER ==========
        header_frame = tk.Frame(self.root, bg="#2c3e50", height=70)
        header_frame.pack(fill=tk.X)
        header_frame.pack_propagate(False)

        title_label = tk.Label(
            header_frame, 
            text="💰 INVOICE PAYMENT MATCHER",
            font=("Arial", 18, "bold"),
            fg="white",
            bg="#2c3e50"
        )
        title_label.pack(pady=15)

        # ========== MAIN CONTAINER ==========
        main_container = tk.Frame(self.root, bg="#f4f7f6")
        main_container.pack(fill=tk.BOTH, expand=True, padx=20, pady=10)

        # --- LEFT PANEL (Inputs) ---
        left_panel = tk.LabelFrame(
            main_container, text=" 📋 Danh sách hóa đơn ",
            font=("Arial", 11, "bold"), bg="#f4f7f6", fg="#34495e"
        )
        left_panel.pack(side=tk.LEFT, fill=tk.BOTH, expand=True, padx=(0, 10))

        # Input Row
        input_frame = tk.Frame(left_panel, bg="#f4f7f6")
        input_frame.pack(fill=tk.X, padx=10, pady=10)

        tk.Label(input_frame, text="Số tiền (AUD):", bg="#f4f7f6").pack(side=tk.LEFT)
        self.invoice_entry = tk.Entry(input_frame, font=("Arial", 11), width=12)
        self.invoice_entry.pack(side=tk.LEFT, padx=5)
        self.invoice_entry.bind('<Return>', lambda e: self.add_invoice())

        add_btn = tk.Button(
            input_frame, text="➕ Thêm", command=self.add_invoice,
            bg="#27ae60", fg="white", relief=tk.FLAT, padx=10, cursor="hand2"
        )
        add_btn.pack(side=tk.LEFT)

        # Listbox for Invoices
        list_frame = tk.Frame(left_panel, bg="#f4f7f6")
        list_frame.pack(fill=tk.BOTH, expand=True, padx=10, pady=5)

        self.invoice_listbox = tk.Listbox(
            list_frame, font=("Courier New", 10), selectmode=tk.SINGLE, height=15
        )
        self.invoice_listbox.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)

        list_scroll = tk.Scrollbar(list_frame, command=self.invoice_listbox.yview)
        list_scroll.pack(side=tk.RIGHT, fill=tk.Y)
        self.invoice_listbox.config(yscrollcommand=list_scroll.set)

        # Control Buttons
        ctl_btn_frame = tk.Frame(left_panel, bg="#f4f7f6")
        ctl_btn_frame.pack(fill=tk.X, padx=10, pady=5)

        tk.Button(ctl_btn_frame, text="🗑️ Xóa dòng", command=self.delete_invoice, bg="#e74c3c", fg="white", relief=tk.FLAT).pack(side=tk.LEFT, padx=2)
        tk.Button(ctl_btn_frame, text="🔄 Reset", command=self.clear_all, bg="#95a5a6", fg="white", relief=tk.FLAT).pack(side=tk.LEFT, padx=2)

        # Payment Amount Entry
        pay_frame = tk.Frame(left_panel, bg="#ecf0f1", bd=1, relief=tk.GROOVE)
        pay_frame.pack(fill=tk.X, padx=10, pady=15)
        
        tk.Label(pay_frame, text="SỐ TIỀN THANH TOÁN (PAYMENT):", font=("Arial", 9, "bold"), bg="#ecf0f1").pack(pady=(5,0))
        self.payment_entry = tk.Entry(pay_frame, font=("Arial", 14, "bold"), justify='center')
        self.payment_entry.pack(fill=tk.X, padx=20, pady=10)
        self.payment_entry.bind('<Return>', lambda e: self.find_combinations())

        # Action Button
        search_btn = tk.Button(
            left_panel, text="🔍 TÌM KIẾM TỔ HỢP", command=self.find_combinations,
            bg="#3498db", fg="white", font=("Arial", 12, "bold"), height=2, cursor="hand2"
        )
        search_btn.pack(fill=tk.X, padx=10, pady=10)

        # --- RIGHT PANEL (Results) ---
        right_panel = tk.LabelFrame(
            main_container, text=" ✅ Kết quả đối soát ",
            font=("Arial", 11, "bold"), bg="#f4f7f6", fg="#2c3e50"
        )
        right_panel.pack(side=tk.RIGHT, fill=tk.BOTH, expand=True, padx=(10, 0))

        self.results_text = scrolledtext.ScrolledText(
            right_panel, font=("Courier New", 10), bg="white", padx=10, pady=10
        )
        self.results_text.pack(fill=tk.BOTH, expand=True, padx=10, pady=10)

        export_btn = tk.Button(
            right_panel, text="📄 Xuất kết quả (.txt)", command=self.export_results,
            bg="#16a085", fg="white", font=("Arial", 9, "bold"), relief=tk.FLAT, pady=5
        )
        export_btn.pack(fill=tk.X, padx=10, pady=10)

    # ========== LOGIC METHODS ==========

    def add_invoice(self):
        try:
            val_str = self.invoice_entry.get().replace(',', '').strip()
            if not val_str: return
            val = float(val_str)
            self.invoices.append(val)
            self.update_listbox()
            self.invoice_entry.delete(0, tk.END)
            self.invoice_entry.focus()
        except ValueError:
            messagebox.showerror("Lỗi", "Vui lòng nhập số hợp lệ")

    def delete_invoice(self):
        selection = self.invoice_listbox.curselection()
        if selection:
            idx = selection[0]
            if idx < len(self.invoices):
                del self.invoices[idx]
                self.update_listbox()
        else:
            messagebox.showwarning("Chú ý", "Hãy chọn một hóa đơn để xóa")

    def clear_all(self):
        if messagebox.askyesno("Xác nhận", "Xóa toàn bộ danh sách?"):
            self.invoices = []
            self.update_listbox()
            self.results_text.delete(1.0, tk.END)

    def update_listbox(self):
        self.invoice_listbox.delete(0, tk.END)
        for i, val in enumerate(self.invoices, 1):
            self.invoice_listbox.insert(tk.END, f"Hóa đơn {i:02d}: {val:15,.2f} AUD")
        
        if self.invoices:
            self.invoice_listbox.insert(tk.END, "-" * 35)
            self.invoice_listbox.insert(tk.END, f"TỔNG CỘNG:  {sum(self.invoices):15,.2f} AUD")

    def find_combinations(self):
        if not self.invoices:
            messagebox.showwarning("Thiếu dữ liệu", "Vui lòng nhập hóa đơn trước.")
            return
        
        try:
            target = float(self.payment_entry.get().replace(',', '').strip())
        except ValueError:
            messagebox.showerror("Lỗi", "Số tiền thanh toán không hợp lệ.")
            return

        self.results_text.delete(1.0, tk.END)
        self.results_text.insert(tk.END, "Đang tìm kiếm... vui lòng đợi...\n")
        self.root.update()

        solutions = []
        tolerance = 0.01

        # Search Algorithm
        for r in range(1, len(self.invoices) + 1):
            for combo_indices in combinations(range(len(self.invoices)), r):
                current_sum = sum(self.invoices[i] for i in combo_indices)
                if abs(current_sum - target) <= tolerance:
                    solutions.append({
                        'indices': [i + 1 for i in combo_indices],
                        'values': [self.invoices[i] for i in combo_indices],
                        'total': current_sum
                    })

        self.display_results(target, solutions)

    def display_results(self, target, solutions):
        self.results_text.delete(1.0, tk.END)
        sep = "=" * 55 + "\n"
        
        # Build string step by step to avoid SyntaxErrors
        header = sep
        header += "           KẾT QUẢ ĐỐI SOÁT HÓA ĐƠN\n"
        header += f" Ngày thực hiện: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}\n"
        header += sep
        header += f" Số lượng hóa đơn: {len(self.invoices)}\n"
        header += f" Tổng tiền tất cả: {sum(self.invoices):,.2f} AUD\n"
        header += f" Payment cần tìm:  {target:,.2f} AUD\n"
        header += sep + "\n"
        
        self.results_text.insert(tk.END, header)

        if solutions:
            self.results_text.insert(tk.END, f"✅ TÌM THẤY {len(solutions)} TỔ HỢP KHỚP:\n\n")
            for idx, sol in enumerate(solutions, 1):
                res = f"TỔ HỢP #{idx}:\n"
                res += f" 📋 Hóa đơn số: {', '.join(map(str, sol['indices']))}\n"
                vals = " + ".join([f"{v:,.2f}" for v in sol['values']])
                res += f" 💰 Chi tiết:   {vals}\n"
                res += f" ✓ Tổng cộng:  {sol['total']:,.2f} AUD\n"
                res += "-" * 45 + "\n"
                self.results_text.insert(tk.END, res)
        else:
            self.results_text.insert(tk.END, "❌ KHÔNG TÌM THẤY TỔ HỢP NÀO KHỚP.\n")

    def export_results(self):
        content = self.results_text.get(1.0, tk.END).strip()
        if not content: return
        
        file_path = filedialog.asksaveasfilename(
            defaultextension=".txt", 
            filetypes=[("Text files", "*.txt")],
            initialfile=f"Result_{datetime.now().strftime('%Y%m%d_%H%M')}.txt"
        )
        if file_path:
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(content)
            messagebox.showinfo("Thành công", "Đã xuất kết quả.")

if __name__ == "__main__":
    root = tk.Tk()
    app = InvoiceMatcherGUI(root)
    
    # Center Window
    root.update_idletasks()
    w, h = 1000, 800
    x = (root.winfo_screenwidth() // 2) - (w // 2)
    y = (root.winfo_screenheight() // 2) - (h // 2)
    root.geometry(f'{w}x{h}+{x}+{y}')
    
    root.mainloop()