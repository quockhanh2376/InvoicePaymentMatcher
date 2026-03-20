"""Tkinter GUI for matching invoice combinations to a payment amount."""

import tkinter as tk
from tkinter import filedialog, messagebox, scrolledtext

from invoice_payment_matcher import find_invoice_combinations


class InvoiceMatcherApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Invoice Payment Matcher")
        self.root.geometry("960x700")
        self.root.minsize(860, 620)

        self.invoices = []
        self._build_ui()

    def _build_ui(self):
        container = tk.Frame(self.root, padx=16, pady=16)
        container.pack(fill=tk.BOTH, expand=True)

        header = tk.Label(
            container,
            text="Invoice Payment Matcher",
            font=("Segoe UI", 18, "bold"),
        )
        header.pack(anchor="w", pady=(0, 12))

        body = tk.Frame(container)
        body.pack(fill=tk.BOTH, expand=True)

        left = tk.LabelFrame(body, text="Invoice Input", padx=12, pady=12)
        left.pack(side=tk.LEFT, fill=tk.BOTH, expand=False, padx=(0, 8))

        right = tk.LabelFrame(body, text="Results", padx=12, pady=12)
        right.pack(side=tk.RIGHT, fill=tk.BOTH, expand=True, padx=(8, 0))

        input_row = tk.Frame(left)
        input_row.pack(fill=tk.X, pady=(0, 10))

        tk.Label(input_row, text="Amount").pack(side=tk.LEFT)
        self.invoice_entry = tk.Entry(input_row, width=18, font=("Segoe UI", 11))
        self.invoice_entry.pack(side=tk.LEFT, padx=8)
        self.invoice_entry.bind("<Return>", lambda _: self.add_invoice())
        self.invoice_entry.focus_set()

        tk.Button(input_row, text="Add", command=self.add_invoice, width=10).pack(side=tk.LEFT)

        self.invoice_listbox = tk.Listbox(left, height=18, width=34, font=("Consolas", 10))
        self.invoice_listbox.pack(fill=tk.BOTH, expand=True, pady=(0, 10))

        controls = tk.Frame(left)
        controls.pack(fill=tk.X, pady=(0, 12))
        tk.Button(controls, text="Delete Selected", command=self.delete_selected).pack(fill=tk.X, pady=2)
        tk.Button(controls, text="Clear All", command=self.clear_all).pack(fill=tk.X, pady=2)

        payment_frame = tk.LabelFrame(left, text="Target Payment", padx=10, pady=10)
        payment_frame.pack(fill=tk.X, pady=(0, 12))

        self.payment_entry = tk.Entry(payment_frame, justify="center", font=("Segoe UI", 13, "bold"))
        self.payment_entry.pack(fill=tk.X)
        self.payment_entry.bind("<Return>", lambda _: self.find_matches())

        tk.Button(left, text="Find Matches", command=self.find_matches, height=2).pack(fill=tk.X)
        tk.Button(left, text="Export Results", command=self.export_results).pack(fill=tk.X, pady=(8, 0))

        self.results_text = scrolledtext.ScrolledText(
            right,
            wrap=tk.WORD,
            font=("Consolas", 10),
            state=tk.DISABLED,
        )
        self.results_text.pack(fill=tk.BOTH, expand=True)

        self._set_results("Enter invoice amounts, then enter the payment amount and click Find Matches.")

    def add_invoice(self):
        raw_value = self.invoice_entry.get().replace(",", "").strip()
        if not raw_value:
            return

        try:
            amount = float(raw_value)
        except ValueError:
            messagebox.showerror("Invalid amount", "Enter a valid number, for example 1500.50.")
            return

        if amount <= 0:
            messagebox.showerror("Invalid amount", "Amount must be greater than zero.")
            return

        self.invoices.append(amount)
        self.invoice_entry.delete(0, tk.END)
        self._refresh_invoice_list()

    def delete_selected(self):
        selection = self.invoice_listbox.curselection()
        if not selection:
            messagebox.showwarning("No selection", "Select an invoice to delete.")
            return

        index = selection[0]
        if index >= len(self.invoices):
            return

        del self.invoices[index]
        self._refresh_invoice_list()

    def clear_all(self):
        if not self.invoices:
            return

        self.invoices.clear()
        self.payment_entry.delete(0, tk.END)
        self._refresh_invoice_list()
        self._set_results("All invoices cleared.")

    def find_matches(self):
        if not self.invoices:
            messagebox.showwarning("No invoices", "Add at least one invoice amount first.")
            return

        raw_target = self.payment_entry.get().replace(",", "").strip()
        try:
            target = float(raw_target)
        except ValueError:
            messagebox.showerror("Invalid payment", "Enter a valid payment amount.")
            return

        if target <= 0:
            messagebox.showerror("Invalid payment", "Payment amount must be greater than zero.")
            return

        solutions = find_invoice_combinations(self.invoices, target)

        lines = [
            "Invoice Payment Matcher",
            "=" * 60,
            f"Invoice count: {len(self.invoices)}",
            f"Total invoices: {sum(self.invoices):,.2f}",
            f"Target payment: {target:,.2f}",
            "=" * 60,
            "",
        ]

        if solutions:
            lines.append(f"Found {len(solutions)} matching combination(s).")
            lines.append("")
            for idx, solution in enumerate(solutions, start=1):
                invoice_numbers = ", ".join(str(num) for num in solution["invoice_numbers"])
                amount_breakdown = " + ".join(f"{amount:,.2f}" for amount in solution["invoice_amounts"])
                lines.append(f"Combination {idx}")
                lines.append(f"Invoice numbers: {invoice_numbers}")
                lines.append(f"Amounts: {amount_breakdown}")
                lines.append(f"Total: {solution['total']:,.2f}")
                lines.append("-" * 40)
        else:
            lines.append("No matching combination found.")

        self._set_results("\n".join(lines).rstrip())

    def export_results(self):
        content = self.results_text.get("1.0", tk.END).strip()
        if not content:
            messagebox.showwarning("No results", "There is no result text to export.")
            return

        file_path = filedialog.asksaveasfilename(
            defaultextension=".txt",
            filetypes=[("Text files", "*.txt"), ("All files", "*.*")],
            initialfile="invoice_match_results.txt",
        )
        if not file_path:
            return

        with open(file_path, "w", encoding="utf-8") as file:
            file.write(content)

        messagebox.showinfo("Export complete", "Results exported successfully.")

    def _refresh_invoice_list(self):
        self.invoice_listbox.delete(0, tk.END)
        for idx, amount in enumerate(self.invoices, start=1):
            self.invoice_listbox.insert(tk.END, f"#{idx:02d}  {amount:>15,.2f}")

        if self.invoices:
            self.invoice_listbox.insert(tk.END, "-" * 24)
            self.invoice_listbox.insert(tk.END, f"Total {sum(self.invoices):>15,.2f}")

    def _set_results(self, text):
        self.results_text.config(state=tk.NORMAL)
        self.results_text.delete("1.0", tk.END)
        self.results_text.insert(tk.END, text)
        self.results_text.config(state=tk.DISABLED)


def main():
    root = tk.Tk()
    app = InvoiceMatcherApp(root)
    root.update_idletasks()

    width = 960
    height = 700
    x = (root.winfo_screenwidth() - width) // 2
    y = (root.winfo_screenheight() - height) // 2
    root.geometry(f"{width}x{height}+{x}+{y}")

    root.mainloop()


if __name__ == "__main__":
    main()
