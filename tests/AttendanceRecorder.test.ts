import { describe, it, expect, beforeEach } from "vitest";
import { ClarityValue, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_STUDENT = 101;
const ERR_INVALID_SCHOOL = 102;
const ERR_INVALID_DATE = 103;
const ERR_ALREADY_RECORDED = 104;
const ERR_INVALID_TIMESTAMP = 105;
const ERR_BATCH_LIMIT_EXCEEDED = 106;
const ERR_INVALID_TEACHER = 107;
const ERR_SCHOOL_NOT_ACTIVE = 108;
const ERR_STUDENT_NOT_ENROLLED = 109;
const ERR_DATE_IN_FUTURE = 110;
const ERR_DATE_TOO_OLD = 111;
const ERR_INVALID_STATUS = 112;
const ERR_MAX_ATTENDANCE_EXCEEDED = 113;
const ERR_INVALID_HASH = 114;
const ERR_TEACHER_NOT_ASSIGNED = 115;
const ERR_INVALID_BATCH_SIZE = 116;
const ERR_RECORD_EXPIRED = 117;
const ERR_INVALID_LOCATION = 118;
const ERR_INVALID_PROOF = 119;
const ERR_AUDIT_NOT_ALLOWED = 120;

interface AttendanceRecord {
  schoolId: number;
  date: number;
  studentId: number;
  status: boolean;
  timestamp: number;
  teacher: string;
  hash: Uint8Array;
  location: string;
  proof: Uint8Array | null;
}

interface DailySummary {
  present: number;
  absent: number;
  total: number;
}

interface AuditLog {
  auditor: string;
  recordId: number;
  timestamp: number;
  result: boolean;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class AttendanceRecorderMock {
  state: {
    nextRecordId: number;
    maxBatchSize: number;
    recordRetentionDays: number;
    teacherRegistryContract: string | null;
    studentRegistryContract: string | null;
    schoolRegistryContract: string | null;
    auditFee: number;
    attendanceRecords: Map<number, AttendanceRecord>;
    dailyAttendance: Map<string, DailySummary>;
    teacherAssignments: Map<string, boolean>;
    attendanceByStudent: Map<string, boolean>;
    auditLogs: Map<number, AuditLog>;
  } = {
    nextRecordId: 0,
    maxBatchSize: 50,
    recordRetentionDays: 365,
    teacherRegistryContract: null,
    studentRegistryContract: null,
    schoolRegistryContract: null,
    auditFee: 100,
    attendanceRecords: new Map(),
    dailyAttendance: new Map(),
    teacherAssignments: new Map(),
    attendanceByStudent: new Map(),
    auditLogs: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextRecordId: 0,
      maxBatchSize: 50,
      recordRetentionDays: 365,
      teacherRegistryContract: null,
      studentRegistryContract: null,
      schoolRegistryContract: null,
      auditFee: 100,
      attendanceRecords: new Map(),
      dailyAttendance: new Map(),
      teacherAssignments: new Map(),
      attendanceByStudent: new Map(),
      auditLogs: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setTeacherRegistry(contract: string): Result<boolean> {
    if (contract === "SP000000000000000000002Q6VF78") return { ok: false, value: false };
    if (this.state.teacherRegistryContract !== null) return { ok: false, value: false };
    this.state.teacherRegistryContract = contract;
    return { ok: true, value: true };
  }

  setStudentRegistry(contract: string): Result<boolean> {
    if (contract === "SP000000000000000000002Q6VF78") return { ok: false, value: false };
    if (this.state.studentRegistryContract !== null) return { ok: false, value: false };
    this.state.studentRegistryContract = contract;
    return { ok: true, value: true };
  }

  setSchoolRegistry(contract: string): Result<boolean> {
    if (contract === "SP000000000000000000002Q6VF78") return { ok: false, value: false };
    if (this.state.schoolRegistryContract !== null) return { ok: false, value: false };
    this.state.schoolRegistryContract = contract;
    return { ok: true, value: true };
  }

  assignTeacherToSchool(teacher: string, schoolId: number): Result<boolean> {
    if (!this.state.schoolRegistryContract) return { ok: false, value: false };
    if (teacher === "SP000000000000000000002Q6VF78") return { ok: false, value: false };
    if (schoolId <= 0) return { ok: false, value: false };
    const key = `${teacher}-${schoolId}`;
    this.state.teacherAssignments.set(key, true);
    return { ok: true, value: true };
  }

  recordAttendance(
    schoolId: number,
    studentId: number,
    date: number,
    status: boolean,
    hash: Uint8Array,
    location: string,
    proof: Uint8Array | null
  ): Result<number> {
    if (!this.state.teacherRegistryContract) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!this.state.studentRegistryContract) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!this.state.schoolRegistryContract) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (schoolId <= 0) return { ok: false, value: ERR_INVALID_SCHOOL };
    if (studentId <= 0) return { ok: false, value: ERR_INVALID_STUDENT };
    if (date < this.blockHeight - 30 || date > this.blockHeight) return { ok: false, value: ERR_INVALID_DATE };
    if (hash.length !== 32) return { ok: false, value: ERR_INVALID_HASH };
    if (location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (proof && proof.length !== 64) return { ok: false, value: ERR_INVALID_PROOF };
    const assignKey = `${this.caller}-${schoolId}`;
    if (!this.state.teacherAssignments.get(assignKey)) return { ok: false, value: ERR_TEACHER_NOT_ASSIGNED };
    const studentKey = `${studentId}-${date}`;
    if (this.state.attendanceByStudent.has(studentKey)) return { ok: false, value: ERR_ALREADY_RECORDED };

    const id = this.state.nextRecordId;
    const record: AttendanceRecord = {
      schoolId,
      date,
      studentId,
      status,
      timestamp: this.blockHeight,
      teacher: this.caller,
      hash,
      location,
      proof,
    };
    this.state.attendanceRecords.set(id, record);
    this.state.attendanceByStudent.set(studentKey, status);
    const dailyKey = `${schoolId}-${date}`;
    const summary = this.state.dailyAttendance.get(dailyKey) || { present: 0, absent: 0, total: 0 };
    if (status) {
      summary.present += 1;
    } else {
      summary.absent += 1;
    }
    summary.total += 1;
    this.state.dailyAttendance.set(dailyKey, summary);
    this.state.nextRecordId += 1;
    return { ok: true, value: id };
  }

  batchRecordAttendance(entries: Array<{
    schoolId: number;
    studentId: number;
    date: number;
    status: boolean;
    hash: Uint8Array;
    location: string;
    proof: Uint8Array | null;
  }>): Result<number> {
    if (entries.length > this.state.maxBatchSize) return { ok: false, value: ERR_BATCH_LIMIT_EXCEEDED };
    let count = 0;
    for (const entry of entries) {
      const res = this.recordAttendance(
        entry.schoolId,
        entry.studentId,
        entry.date,
        entry.status,
        entry.hash,
        entry.location,
        entry.proof
      );
      if (!res.ok) return { ok: false, value: res.value };
      count += 1;
    }
    return { ok: true, value: count };
  }

  auditRecord(recordId: number): Result<boolean> {
    const record = this.state.attendanceRecords.get(recordId);
    if (!record) return { ok: false, value: false };
    this.stxTransfers.push({ amount: this.state.auditFee, from: this.caller, to: "contract" });
    if (record.timestamp < this.blockHeight - this.state.recordRetentionDays) return { ok: false, value: ERR_RECORD_EXPIRED };
    const nextAuditId = this.state.auditLogs.size;
    const log: AuditLog = {
      auditor: this.caller,
      recordId,
      timestamp: this.blockHeight,
      result: true,
    };
    this.state.auditLogs.set(nextAuditId, log);
    return { ok: true, value: true };
  }

  getRecordCount(): Result<number> {
    return { ok: true, value: this.state.nextRecordId };
  }

  verifyAttendance(studentId: number, date: number): Result<boolean | undefined> {
    const key = `${studentId}-${date}`;
    return { ok: true, value: this.state.attendanceByStudent.get(key) };
  }
}

describe("AttendanceRecorder", () => {
  let contract: AttendanceRecorderMock;

  beforeEach(() => {
    contract = new AttendanceRecorderMock();
    contract.reset();
  });

  it("sets teacher registry successfully", () => {
    const result = contract.setTeacherRegistry("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.teacherRegistryContract).toBe("ST2TEST");
  });

  it("rejects invalid teacher registry", () => {
    const result = contract.setTeacherRegistry("SP000000000000000000002Q6VF78");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("assigns teacher to school successfully", () => {
    contract.setSchoolRegistry("ST3TEST");
    const result = contract.assignTeacherToSchool("ST4TEACHER", 1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
  });

  it("records attendance successfully", () => {
    contract.setTeacherRegistry("ST2TEST");
    contract.setStudentRegistry("ST3TEST");
    contract.setSchoolRegistry("ST4TEST");
    contract.assignTeacherToSchool("ST1TEST", 1);
    const hash = new Uint8Array(32).fill(0);
    const result = contract.recordAttendance(1, 1, 0, true, hash, "LocationX", null);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const record = contract.state.attendanceRecords.get(0);
    expect(record?.schoolId).toBe(1);
    expect(record?.studentId).toBe(1);
    expect(record?.status).toBe(true);
  });

  it("rejects attendance without registries", () => {
    const hash = new Uint8Array(32).fill(0);
    const result = contract.recordAttendance(1, 1, 0, true, hash, "LocationX", null);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects duplicate attendance", () => {
    contract.setTeacherRegistry("ST2TEST");
    contract.setStudentRegistry("ST3TEST");
    contract.setSchoolRegistry("ST4TEST");
    contract.assignTeacherToSchool("ST1TEST", 1);
    const hash = new Uint8Array(32).fill(0);
    contract.recordAttendance(1, 1, 0, true, hash, "LocationX", null);
    const result = contract.recordAttendance(1, 1, 0, false, hash, "LocationX", null);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_RECORDED);
  });

  it("processes batch attendance successfully", () => {
    contract.setTeacherRegistry("ST2TEST");
    contract.setStudentRegistry("ST3TEST");
    contract.setSchoolRegistry("ST4TEST");
    contract.assignTeacherToSchool("ST1TEST", 1);
    const hash = new Uint8Array(32).fill(0);
    const entries = [
      { schoolId: 1, studentId: 1, date: 0, status: true, hash, location: "Loc1", proof: null },
      { schoolId: 1, studentId: 2, date: 0, status: false, hash, location: "Loc2", proof: null },
    ];
    const result = contract.batchRecordAttendance(entries);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("rejects batch exceeding limit", () => {
    const entries: Array<any> = new Array(51).fill({});
    const result = contract.batchRecordAttendance(entries);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_BATCH_LIMIT_EXCEEDED);
  });

  it("audits record successfully", () => {
    contract.setTeacherRegistry("ST2TEST");
    contract.setStudentRegistry("ST3TEST");
    contract.setSchoolRegistry("ST4TEST");
    contract.assignTeacherToSchool("ST1TEST", 1);
    const hash = new Uint8Array(32).fill(0);
    contract.recordAttendance(1, 1, 0, true, hash, "LocationX", null);
    const result = contract.auditRecord(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.stxTransfers).toEqual([{ amount: 100, from: "ST1TEST", to: "contract" }]);
  });

  it("rejects expired record audit", () => {
    contract.setTeacherRegistry("ST2TEST");
    contract.setStudentRegistry("ST3TEST");
    contract.setSchoolRegistry("ST4TEST");
    contract.assignTeacherToSchool("ST1TEST", 1);
    const hash = new Uint8Array(32).fill(0);
    contract.recordAttendance(1, 1, 0, true, hash, "LocationX", null);
    contract.blockHeight += 366;
    const result = contract.auditRecord(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_RECORD_EXPIRED);
  });

  it("gets record count correctly", () => {
    contract.setTeacherRegistry("ST2TEST");
    contract.setStudentRegistry("ST3TEST");
    contract.setSchoolRegistry("ST4TEST");
    contract.assignTeacherToSchool("ST1TEST", 1);
    const hash = new Uint8Array(32).fill(0);
    contract.recordAttendance(1, 1, 0, true, hash, "LocationX", null);
    contract.recordAttendance(1, 2, 0, false, hash, "LocationX", null);
    const result = contract.getRecordCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("verifies attendance correctly", () => {
    contract.setTeacherRegistry("ST2TEST");
    contract.setStudentRegistry("ST3TEST");
    contract.setSchoolRegistry("ST4TEST");
    contract.assignTeacherToSchool("ST1TEST", 1);
    const hash = new Uint8Array(32).fill(0);
    contract.recordAttendance(1, 1, 0, true, hash, "LocationX", null);
    const result = contract.verifyAttendance(1, 0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.verifyAttendance(3, 0);
    expect(result2.ok).toBe(true);
    expect(result2.value).toBeUndefined();
  });

  it("handles invalid hash length", () => {
    contract.setTeacherRegistry("ST2TEST");
    contract.setStudentRegistry("ST3TEST");
    contract.setSchoolRegistry("ST4TEST");
    contract.assignTeacherToSchool("ST1TEST", 1);
    const hash = new Uint8Array(31).fill(0);
    const result = contract.recordAttendance(1, 1, 0, true, hash, "LocationX", null);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_HASH);
  });

  it("updates daily summary correctly", () => {
    contract.setTeacherRegistry("ST2TEST");
    contract.setStudentRegistry("ST3TEST");
    contract.setSchoolRegistry("ST4TEST");
    contract.assignTeacherToSchool("ST1TEST", 1);
    const hash = new Uint8Array(32).fill(0);
    contract.recordAttendance(1, 1, 0, true, hash, "LocationX", null);
    contract.recordAttendance(1, 2, 0, false, hash, "LocationX", null);
    const summary = contract.state.dailyAttendance.get("1-0");
    expect(summary?.present).toBe(1);
    expect(summary?.absent).toBe(1);
    expect(summary?.total).toBe(2);
  });

  it("uses Clarity types for parameters", () => {
    const schoolId = uintCV(1);
    const studentId = uintCV(1);
    expect(schoolId.value).toEqual(BigInt(1));
    expect(studentId.value).toEqual(BigInt(1));
  });
});