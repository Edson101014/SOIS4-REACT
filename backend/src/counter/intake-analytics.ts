import type { RowDataPacket } from 'mysql2';
import type { Brand } from '../auth/session.ts';
import { db } from '../db/pool.ts';

const dayMs = 24 * 60 * 60 * 1000;
const localOffsetMs = 8 * 60 * 60 * 1000;
const windowDays = 30;

interface DailyIntakeRow extends RowDataPacket {
  day: string;
  chargeable: number | string;
  underWarranty: number | string;
}

function sqlTimestamp(timestamp: number) {
  return new Date(timestamp).toISOString().slice(0, 19).replace('T', ' ');
}

export async function readIntakeAnalytics(brand: Brand) {
  // Intake timestamps are stored in UTC. Dashboard dates follow Philippine time.
  const today = new Date(Date.now() + localOffsetMs).setUTCHours(0, 0, 0, 0);
  const firstDay = today - (windowDays - 1) * dayMs;
  const [rows] = await db.execute<DailyIntakeRow[]>(
    `SELECT DATE_FORMAT(CONVERT_TZ(received_at, '+00:00', '+08:00'), '%Y-%m-%d') AS day,
        SUM(warranty_code = 'CH') AS chargeable, SUM(warranty_code = 'UW') AS underWarranty
      FROM incoming_units
      WHERE brand = ? AND received_at >= ? AND received_at < ?
      GROUP BY day`,
    [brand, sqlTimestamp(firstDay - localOffsetMs), sqlTimestamp(today + dayMs - localOffsetMs)],
  );
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const days = Array.from({ length: windowDays }, (_, index) => {
    const date = new Date(firstDay + index * dayMs).toISOString().slice(0, 10);
    const row = byDay.get(date);
    return { date, chargeable: Number(row?.chargeable ?? 0), underWarranty: Number(row?.underWarranty ?? 0) };
  });

  return { brand, days };
}
