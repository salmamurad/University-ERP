import {
  query,
  queryOne,
  withTransaction,
  txQuery,
  txQueryOne,
} from "../../db/pool.js";
import { AppError } from "../../utils/AppError.js";
import { APPROVED_STATUS } from "../../config/constants.js";
import { getPagination, paged, likeSearch } from "../../utils/pagination.js";
import { getSort } from "../../utils/sort.js";

const APPLICATION_SORTS = ["application_id", "applicant_name", "status"];
const DOCUMENT_SORTS = ["doc_id", "doc_type", "application_id"];

export async function listApplications(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(
    queryParams,
    APPLICATION_SORTS,
    "application_id"
  );
  const search = likeSearch(queryParams.search);
  const status = queryParams.status || null;

  let hasStudent = null;
  if (queryParams.hasStudent === "true") hasStudent = 1;
  if (queryParams.hasStudent === "false") hasStudent = 0;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("(a.applicant_name LIKE @search OR a.status LIKE @search)");
    params.search = search;
  }

  if (status) {
    conditions.push("a.status = @status");
    params.status = status;
  }

  if (hasStudent === 1) conditions.push("s.student_id IS NOT NULL");
  if (hasStudent === 0) conditions.push("s.student_id IS NULL");

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        a.application_id,
        a.applicant_name,
        a.status,
        (SELECT COUNT(*) FROM Admission_Document d WHERE d.application_id = a.application_id) AS document_count,
        s.student_id,
        s.name AS student_name
     FROM Application a
     LEFT JOIN Student s ON s.application_id = a.application_id
     ${where}
     ORDER BY a.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total
     FROM Application a
     LEFT JOIN Student s ON s.application_id = a.application_id
     ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

export async function getApplication(applicationId) {
  const application = await queryOne(
    `SELECT
        a.application_id,
        a.applicant_name,
        a.status,
        s.student_id,
        s.name AS student_name
     FROM Application a
     LEFT JOIN Student s ON s.application_id = a.application_id
     WHERE a.application_id = @applicationId`,
    { applicationId }
  );

  if (!application) {
    throw new AppError(404, "Application not found.", "NOT_FOUND");
  }

  const documents = await query(
    `SELECT doc_id, application_id, doc_type
     FROM Admission_Document
     WHERE application_id = @applicationId
     ORDER BY doc_id DESC`,
    { applicationId }
  );

  return { ...application, documents };
}

export async function createApplication(data) {
  // New applications always start as "Submitted"; review decisions happen later.
  const rows = await query(
    `INSERT INTO Application (applicant_name, status)
     OUTPUT INSERTED.*
     VALUES (@applicant_name, @status)`,
    {
      applicant_name: data.applicant_name,
      status: "Submitted",
    }
  );

  return rows[0];
}

export async function updateApplication(applicationId, data) {
  const existing = await queryOne(
    "SELECT application_id FROM Application WHERE application_id = @applicationId",
    { applicationId }
  );

  if (!existing) {
    throw new AppError(404, "Application not found.", "NOT_FOUND");
  }

  await query(
    `UPDATE Application
     SET applicant_name = @applicant_name
     WHERE application_id = @applicationId`,
    {
      applicationId,
      applicant_name: data.applicant_name,
    }
  );

  return getApplication(applicationId);
}

export async function updateApplicationStatus(applicationId, status) {
  const outcome = await withTransaction(async (transaction) => {
    const application = await txQueryOne(
      transaction,
      `SELECT application_id, applicant_name, status
       FROM Application
       WHERE application_id = @applicationId`,
      { applicationId }
    );

    if (!application) {
      throw new AppError(404, "Application not found.", "NOT_FOUND");
    }

    const student = await txQueryOne(
      transaction,
      "SELECT student_id, name FROM Student WHERE application_id = @applicationId",
      { applicationId }
    );

    // Once a student record exists, the admission decision is final.
    if (student && status !== APPROVED_STATUS) {
      throw new AppError(
        409,
        "This application already has a student record, so its status can no longer be changed.",
        "APPLICATION_HAS_STUDENT",
        { status: "The application is locked after the student record is created." }
      );
    }

    if (status !== application.status) {
      await txQuery(
        transaction,
        "UPDATE Application SET status = @status WHERE application_id = @applicationId",
        { applicationId, status }
      );
    }

    // Approving an application automatically creates its student record.
    let createdStudent = null;
    if (status === APPROVED_STATUS && !student) {
      const rows = await txQuery(
        transaction,
        `INSERT INTO Student (application_id, name)
         OUTPUT INSERTED.*
         VALUES (@applicationId, @name)`,
        { applicationId, name: application.applicant_name }
      );
      createdStudent = rows[0];
    }

    return { createdStudent };
  });

  const application = await getApplication(applicationId);
  return { ...application, createdStudent: outcome.createdStudent };
}

export async function deleteApplication(applicationId) {
  return withTransaction(async (transaction) => {
    const application = await txQueryOne(
      transaction,
      "SELECT application_id FROM Application WHERE application_id = @applicationId",
      { applicationId }
    );

    if (!application) {
      throw new AppError(404, "Application not found.", "NOT_FOUND");
    }

    const student = await txQueryOne(
      transaction,
      "SELECT student_id FROM Student WHERE application_id = @applicationId",
      { applicationId }
    );

    if (student) {
      throw new AppError(
        409,
        "This application has a linked student record. Delete or reassign the student first.",
        "APPLICATION_HAS_STUDENT"
      );
    }

    const deletedDocuments = await txQuery(
      transaction,
      `DELETE FROM Admission_Document
       OUTPUT DELETED.doc_id
       WHERE application_id = @applicationId`,
      { applicationId }
    );

    await txQuery(
      transaction,
      "DELETE FROM Application WHERE application_id = @applicationId",
      { applicationId }
    );

    return { deleted: true, deletedDocuments: deletedDocuments.length };
  });
}

export async function createStudentFromApplication(applicationId, data) {
  return withTransaction(async (transaction) => {
    const application = await txQueryOne(
      transaction,
      `SELECT application_id, applicant_name, status
       FROM Application
       WHERE application_id = @applicationId`,
      { applicationId }
    );

    if (!application) {
      throw new AppError(404, "Application not found.", "NOT_FOUND");
    }

    if (application.status !== APPROVED_STATUS) {
      throw new AppError(
        409,
        `A student can only be created after the application status is "${APPROVED_STATUS}".`,
        "APPLICATION_NOT_APPROVED",
        { status: `Change the application status to "${APPROVED_STATUS}" first.` }
      );
    }

    const existingStudent = await txQueryOne(
      transaction,
      "SELECT student_id FROM Student WHERE application_id = @applicationId",
      { applicationId }
    );

    if (existingStudent) {
      throw new AppError(
        409,
        "A student record already exists for this application.",
        "STUDENT_ALREADY_EXISTS"
      );
    }

    const name = (data.name && data.name.trim()) || application.applicant_name;

    const rows = await txQuery(
      transaction,
      `INSERT INTO Student (application_id, name)
       OUTPUT INSERTED.*
       VALUES (@applicationId, @name)`,
      { applicationId, name }
    );

    return rows[0];
  });
}

export async function listDocuments(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(
    queryParams,
    DOCUMENT_SORTS,
    "doc_id"
  );
  const search = likeSearch(queryParams.search);
  const applicationId = queryParams.application_id
    ? Number(queryParams.application_id)
    : null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("(d.doc_type LIKE @search OR a.applicant_name LIKE @search)");
    params.search = search;
  }

  if (applicationId) {
    conditions.push("d.application_id = @applicationId");
    params.applicationId = applicationId;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        d.doc_id,
        d.application_id,
        d.doc_type,
        a.applicant_name,
        a.status AS application_status
     FROM Admission_Document d
     JOIN Application a ON a.application_id = d.application_id
     ${where}
     ORDER BY d.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total
     FROM Admission_Document d
     JOIN Application a ON a.application_id = d.application_id
     ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

export async function getDocument(docId) {
  const document = await queryOne(
    `SELECT
        d.doc_id,
        d.application_id,
        d.doc_type,
        a.applicant_name,
        a.status AS application_status
     FROM Admission_Document d
     JOIN Application a ON a.application_id = d.application_id
     WHERE d.doc_id = @docId`,
    { docId }
  );

  if (!document) {
    throw new AppError(404, "Admission document not found.", "NOT_FOUND");
  }

  return document;
}

async function assertApplicationExists(applicationId) {
  const application = await queryOne(
    "SELECT application_id FROM Application WHERE application_id = @applicationId",
    { applicationId }
  );

  if (!application) {
    throw new AppError(
      400,
      "The selected application does not exist.",
      "INVALID_APPLICATION",
      { application_id: "Select a valid application." }
    );
  }
}

export async function createDocument(data) {
  await assertApplicationExists(data.application_id);

  const rows = await query(
    `INSERT INTO Admission_Document (application_id, doc_type)
     OUTPUT INSERTED.doc_id
     VALUES (@application_id, @doc_type)`,
    {
      application_id: data.application_id,
      doc_type: data.doc_type,
    }
  );

  return getDocument(rows[0].doc_id);
}

export async function updateDocument(docId, data) {
  const existing = await queryOne(
    "SELECT doc_id FROM Admission_Document WHERE doc_id = @docId",
    { docId }
  );

  if (!existing) {
    throw new AppError(404, "Admission document not found.", "NOT_FOUND");
  }

  await assertApplicationExists(data.application_id);

  await query(
    `UPDATE Admission_Document
     SET application_id = @application_id,
         doc_type = @doc_type
     WHERE doc_id = @docId`,
    {
      docId,
      application_id: data.application_id,
      doc_type: data.doc_type,
    }
  );

  return getDocument(docId);
}

export async function deleteDocument(docId) {
  const existing = await queryOne(
    "SELECT doc_id FROM Admission_Document WHERE doc_id = @docId",
    { docId }
  );

  if (!existing) {
    throw new AppError(404, "Admission document not found.", "NOT_FOUND");
  }

  await query("DELETE FROM Admission_Document WHERE doc_id = @docId", { docId });
  return { deleted: true };
}
