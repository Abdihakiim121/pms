import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Index,
} from 'typeorm';
import {
  NotificationDeliveryStatus,
  NotificationType,
} from '../../../common/enums/notification.enum';

@Entity('notification_logs')
@Index(['branchId'])
export class NotificationLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'enum', enum: NotificationType })
  type: NotificationType;

  @Column({ length: 255 })
  recipient: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  subject: string | null;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'enum', enum: NotificationDeliveryStatus })
  status: NotificationDeliveryStatus;

  @Column({ type: 'timestamp' })
  sentAt: Date;

  @Column({ type: 'int', nullable: true })
  branchId: number | null;

  @Column({ type: 'int', nullable: true })
  tenantId: number | null;
}
