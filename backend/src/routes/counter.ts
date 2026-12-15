import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { findSession, readSessionToken } from '../auth/session.ts';
import type { Brand } from '../auth/session.ts';
import { readIntakeAnalytics } from '../counter/intake-analytics.ts';
import { isUnitCode, readUnitCode, validateIdentity, validateIncoming } from '../counter/validation.ts';
import { readWarrantyLookup } from '../counter/warranty-lookup.ts';
import { db } from '../db/pool.ts';
import { requireJson } from '../http/require-json.ts';

interface CategoryRow extends RowDataPacket {
  category: string;
}

interface ModelRow extends CategoryRow {
  modelNo: string;
}

interface ReceiptRow extends RowDataPacket {
  id: number;
  brand: Brand;
  modelNo: string;
  serialNo: string;
  warrantyCode: 'CH' | 'UW';
  status: string;
  receivedAt: string;
}

export const counterRouter = Router();

counterRouter.use((_request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
});

async function counterSession(request: Request, response: Response) {
  const token = readSessionToken(request);
  const session = token ? await findSession(token) : undefined;

  if (!session) {
    response.status(401).json({ error: 'Sign in to continue.' });
    return;
  }

  if (!session.user.canUseCounter) {
    response.status(403).json({ error: 'This account does not have Counter access.' });
    return;
  }

  if (!session.brand) {
    response.status(409).json({ error: 'Choose a brand before using Counter.' });
    return;
  }

  return { brand: session.brand, employeeCode: session.user.employeeCode };
}

async function modelCategory(brand: Brand, modelNo: string) {
  const [rows] = await db.execute<CategoryRow[]>(
    'SELECT category FROM counter_models WHERE brand = ? AND model_no = ?',
    [brand, modelNo],
  );
  return rows[0]?.category;
}

const receiptSelect =
  "SELECT i.id, i.brand, i.model_no AS modelNo, i.serial_no AS serialNo, i.warranty_code AS warrantyCode, " +
  "i.status_code AS status, DATE_FORMAT(i.received_at, '%Y-%m-%dT%H:%i:%sZ') AS receivedAt " +
  "FROM incoming_units AS i JOIN users AS u ON u.id = i.created_by ";

function receipt(row: ReceiptRow) {
  return {
    reportNo: 'SR' + String(row.id).padStart(8, '0'),
    brand: row.brand,
    modelNo: row.modelNo,
    serialNo: row.serialNo,
    warrantyCode: row.warrantyCode,
    status: row.status,
    location: 'CTR',
    receivedAt: row.receivedAt,
  };
}

async function findSubmission(employeeCode: string, brand: Brand, key: string, database: typeof db | PoolConnection = db) {
  const [rows] = await database.execute<ReceiptRow[]>(
    receiptSelect + 'WHERE u.employee_code = ? AND i.brand = ? AND i.submission_key = ?',
    [employeeCode, brand, key],
  );
  return rows[0];
}

counterRouter.get('/analytics', async (request, response) => {
  const session = await counterSession(request, response);
  if (!session) return;

  response.json(await readIntakeAnalytics(session.brand));
});

counterRouter.get('/warranty', async (request, response) => {
  const session = await counterSession(request, response);
  if (!session) return;

  const modelNo = readUnitCode(request.query.modelNo);
  const serialNo = readUnitCode(request.query.serialNo);
  const fields = validateIdentity(session.brand, modelNo, serialNo);
  if (serialNo === 'SYSGEN') fields.serialNo = 'Enter the serial number printed on the unit.';
  if (Object.keys(fields).length) {
    response.status(422).json({ error: 'Check the model and serial number.', fields });
    return;
  }

  response.json(await readWarrantyLookup(session.brand, modelNo, serialNo));
});

counterRouter.get('/unit', async (request, response) => {
  const session = await counterSession(request, response);
  if (!session) return;

  const modelNo = readUnitCode(request.query.modelNo);
  const serialNo = readUnitCode(request.query.serialNo);
  const errors = validateIdentity(session.brand, modelNo, serialNo);

  if (!errors.modelNo && !errors.serialNo && serialNo !== 'SYSGEN') {
    const [openUnits] = await db.execute<RowDataPacket[]>(
      'SELECT id FROM incoming_units WHERE brand = ? AND model_no = ? AND open_serial = ? LIMIT 1',
      [session.brand, modelNo, serialNo],
    );
    if (openUnits.length) errors.serialNo = 'This unit already has an open incoming report.';
  }

  if (Object.keys(errors).length) {
    response.status(422).json({ error: 'Check the unit details.', fields: errors });
    return;
  }

  const category = await modelCategory(session.brand, modelNo);
  response.json({ category: category ?? null });
});

counterRouter.get('/models', async (request, response) => {
  const session = await counterSession(request, response);
  if (!session) return;

  const prefix = readUnitCode(request.query.prefix);
  if (prefix && !isUnitCode(prefix)) {
    response.status(422).json({ error: 'Enter a valid model number to search.' });
    return;
  }

  const [models] = await db.execute<ModelRow[]>(
    "SELECT model_no AS modelNo, category FROM counter_models WHERE brand = ? AND model_no LIKE ? ESCAPE '!' " +
    'ORDER BY model_no LIMIT 41',
    [session.brand, prefix.replaceAll('_', '!_') + '%'],
  );
  response.json({ models: models.slice(0, 40), hasMore: models.length > 40 });
});

counterRouter.post('/incoming', requireJson, async (request, response) => {
  const session = await counterSession(request, response);
  if (!session) return;

  const entry = validateIncoming(session.brand, request.body);
  if (!entry.errors.submissionKey) {
    const previous = await findSubmission(session.employeeCode, session.brand, entry.submissionKey);
    if (previous) {
      response.json({ report: receipt(previous) });
      return;
    }
  }

  if (!entry.errors.modelNo) {
    const category = await modelCategory(session.brand, entry.modelNo);
    if (category) entry.details.category = category;
    else if (!entry.details.category) entry.errors.category = 'Enter the category for a model outside the local catalog.';
  }

  if (Object.keys(entry.errors).length) {
    response.status(422).json({ error: 'Check the incoming form.', fields: entry.errors });
    return;
  }

  const serialNo = entry.serialNo === 'SYSGEN'
    ? 'SYSGEN' + randomBytes(9).toString('hex').toUpperCase()
    : entry.serialNo;
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();
    const [inserted] = await connection.execute<ResultSetHeader>(
      'INSERT INTO incoming_units ' +
      '(brand, created_by, submission_key, model_no, serial_no, warranty_code, details, received_at) ' +
      'SELECT ?, id, ?, ?, ?, ?, ?, UTC_TIMESTAMP() FROM users WHERE employee_code = ? AND can_use_counter = TRUE',
      [session.brand, entry.submissionKey, entry.modelNo, serialNo, entry.warrantyCode,
        JSON.stringify(entry.details), session.employeeCode],
    );

    if (!inserted.affectedRows) {
      await connection.rollback();
      response.status(403).json({ error: 'This account no longer has Counter access.' });
      return;
    }

    await connection.execute(
      "INSERT INTO incoming_unit_movements (incoming_unit_id, employee_code, status_code, location_code, moved_at) " +
      "VALUES (?, ?, 'INC', 'CTR', UTC_TIMESTAMP())",
      [inserted.insertId, session.employeeCode],
    );

    const saved = await findSubmission(session.employeeCode, session.brand, entry.submissionKey, connection);
    if (!saved) throw new Error('Saved incoming report could not be read.');

    await connection.commit();
    response.status(201).json({ report: receipt(saved) });
  } catch (error) {
    await connection.rollback();
    if (typeof error !== 'object' || !error || !('code' in error) || error.code !== 'ER_DUP_ENTRY') throw error;

    const previous = await findSubmission(session.employeeCode, session.brand, entry.submissionKey, connection);
    if (previous) {
      response.json({ report: receipt(previous) });
      return;
    }

    response.status(409).json({
      error: 'This unit already has an open incoming report.',
      fields: { serialNo: 'This unit already has an open incoming report.' },
    });
  } finally {
    connection.release();
  }
});
