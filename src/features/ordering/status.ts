export const statusText: Record<string, string> = {
  pending: "Waiting for the shop", accepted: "Accepted", preparing: "Being prepared",
  ready_for_pickup: "Ready for pickup", out_for_delivery: "Out for delivery", delivered: "Delivered",
  completed: "Completed", rejected: "Rejected by the shop", cancelled: "Cancelled",
  refund_pending: "Refund pending", refunded: "Refunded",
};
export const orderTime = (value: string) =>
  new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
