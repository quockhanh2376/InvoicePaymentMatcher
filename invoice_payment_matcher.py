"""
INVOICE PAYMENT MATCHING TOOL
Tìm tổ hợp các hóa đơn có tổng bằng số tiền thanh toán (part payment)

Author: IT Support Team
Date: January 2026
"""

from itertools import combinations


def find_invoice_combinations(invoices, payment, tolerance=0.01):
    """
    Tìm tất cả các tổ hợp hóa đơn có tổng bằng số tiền thanh toán

    Args:
        invoices (list): Danh sách các số tiền hóa đơn
        payment (float): Số tiền thanh toán (part payment)
        tolerance (float): Sai số cho phép (mặc định 0.01)

    Returns:
        list: Danh sách các tổ hợp phù hợp
    """
    results = []

    # Thử tất cả các kích thước tổ hợp từ 1 đến len(invoices)
    for r in range(1, len(invoices) + 1):
        # Tạo tất cả các tổ hợp có r phần tử
        for combo in combinations(range(len(invoices)), r):
            # Tính tổng các invoice trong tổ hợp này
            total = sum(invoices[i] for i in combo)

            # Nếu tổng bằng payment (trong phạm vi sai số), lưu kết quả
            if abs(total - payment) <= tolerance:
                invoice_values = [invoices[i] for i in combo]
                invoice_indices = [i + 1 for i in combo]  # +1 để đánh số từ 1
                results.append({
                    'invoice_numbers': invoice_indices,
                    'invoice_amounts': invoice_values,
                    'total': total
                })

    return results


def print_results(invoices, payment, solutions, currency="AUD"):
    """
    In kết quả tìm kiếm ra màn hình

    Args:
        invoices (list): Danh sách hóa đơn
        payment (float): Số tiền thanh toán
        solutions (list): Danh sách các tổ hợp tìm được
        currency (str): Đơn vị tiền tệ (mặc định AUD)
    """
    print("=" * 70)
    print("INVOICE PAYMENT MATCHING - TÌM KIẾM HÓA ĐƠN THANH TOÁN")
    print("=" * 70)

    print(f"\nDanh sách hóa đơn:")
    total_invoices = 0
    for i, amount in enumerate(invoices, 1):
        print(f"  Invoice {i}: {amount:,.2f} {currency}")
        total_invoices += amount

    print(f"\n  Tổng tất cả hóa đơn: {total_invoices:,.2f} {currency}")
    print(f"  Số tiền thanh toán: {payment:,.2f} {currency}")
    print(f"  Chênh lệch: {total_invoices - payment:,.2f} {currency}")

    print("\n" + "=" * 70)

    if solutions:
        print(f"\n✓ Tìm thấy {len(solutions)} tổ hợp phù hợp:\n")
        for idx, sol in enumerate(solutions, 1):
            print(f"Tổ hợp {idx}:")
            print(f"  Hóa đơn số: {', '.join(map(str, sol['invoice_numbers']))}")
            print(f"  Số tiền: {' + '.join(f'{amt:,.2f}' for amt in sol['invoice_amounts'])}")
            print(f"  Tổng cộng: {sol['total']:,.2f} {currency}")
            if len(solutions) > 1:
                print()
    else:
        print("\n✗ Không tìm thấy tổ hợp nào có tổng bằng số tiền thanh toán!")
        print("  Gợi ý: Kiểm tra lại số tiền hoặc tăng tolerance (sai số cho phép)")

    print("=" * 70)


def main():
    """
    Hàm chính - chạy chương trình
    """
    print("\n" + "=" * 70)
    print("CHƯƠNG TRÌNH TÌM KIẾM HÓA ĐƠN THANH TOÁN")
    print("=" * 70)

    # ==================== VÍ DỤ 1 ====================
    print("\n[VÍ DỤ 1] - 5 hóa đơn, payment = 350")
    invoices_1 = [100, 200, 150, 300, 250]
    payment_1 = 350

    solutions_1 = find_invoice_combinations(invoices_1, payment_1)
    print_results(invoices_1, payment_1, solutions_1)

    # ==================== VÍ DỤ 2 ====================
    print("\n\n[VÍ DỤ 2] - 5 hóa đơn với số thập phân, payment = 550.50")
    invoices_2 = [123.45, 200.50, 150.00, 300.55, 427.05]
    payment_2 = 550.50

    solutions_2 = find_invoice_combinations(invoices_2, payment_2)
    print_results(invoices_2, payment_2, solutions_2)

    # ==================== VÍ DỤ 3 ====================
    print("\n\n[VÍ DỤ 3] - 7 hóa đơn, payment = 1000")
    invoices_3 = [100, 250, 300, 150, 200, 400, 350]
    payment_3 = 1000

    solutions_3 = find_invoice_combinations(invoices_3, payment_3)
    print_results(invoices_3, payment_3, solutions_3)

    print("\n\n" + "=" * 70)
    print("HƯỚNG DẪN SỬ DỤNG:")
    print("=" * 70)
    print("""
1. Thay đổi dữ liệu của bạn:

   invoices = [100, 200, 150, 300, 250]  # Danh sách hóa đơn
   payment = 350                          # Số tiền khách trả

   solutions = find_invoice_combinations(invoices, payment)
   print_results(invoices, payment, solutions)

2. Tùy chỉnh sai số cho phép (tolerance):

   # Cho phép sai số 1 AUD
   solutions = find_invoice_combinations(invoices, payment, tolerance=1.0)

3. Thay đổi đơn vị tiền tệ:

   print_results(invoices, payment, solutions, currency="VND")
""")
    print("=" * 70)


if __name__ == "__main__":
    main()
