import { type OrderStatus, orderStatusColor } from '@/api/shop';
import { StatusBadge } from '@/components/StatusBadge';
import { useT } from '@/i18n';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useT();
  return <StatusBadge dot value={{ label: t(`shop.orderStatus.${status}`), color: orderStatusColor[status] }} />;
}
