(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-INVALID-STUDENT (err u101))
(define-constant ERR-INVALID-SCHOOL (err u102))
(define-constant ERR-INVALID-DATE (err u103))
(define-constant ERR-ALREADY-RECORDED (err u104))
(define-constant ERR-INVALID-TIMESTAMP (err u105))
(define-constant ERR-BATCH-LIMIT-EXCEEDED (err u106))
(define-constant ERR-INVALID-TEACHER (err u107))
(define-constant ERR-SCHOOL-NOT-ACTIVE (err u108))
(define-constant ERR-STUDENT-NOT-ENROLLED (err u109))
(define-constant ERR-DATE-IN-FUTURE (err u110))
(define-constant ERR-DATE-TOO_OLD (err u111))
(define-constant ERR-INVALID-STATUS (err u112))
(define-constant ERR-MAX-ATTENDANCE-EXCEEDED (err u113))
(define-constant ERR-INVALID-HASH (err u114))
(define-constant ERR-TEACHER-NOT-ASSIGNED (err u115))
(define-constant ERR-INVALID-BATCH-SIZE (err u116))
(define-constant ERR-RECORD-EXPIRED (err u117))
(define-constant ERR-INVALID-LOCATION (err u118))
(define-constant ERR-INVALID-PROOF (err u119))
(define-constant ERR-AUDIT-NOT-ALLOWED (err u120))

(define-data-var next-record-id uint u0)
(define-data-var max-batch-size uint u50)
(define-data-var record-retention-days uint u365)
(define-data-var teacher-registry-contract (optional principal) none)
(define-data-var student-registry-contract (optional principal) none)
(define-data-var school-registry-contract (optional principal) none)
(define-data-var audit-fee uint u100)

(define-map attendance-records
  uint
  {
    school-id: uint,
    date: uint,
    student-id: uint,
    status: bool,
    timestamp: uint,
    teacher: principal,
    hash: (buff 32),
    location: (string-utf8 100),
    proof: (optional (buff 64))
  }
)

(define-map daily-attendance
  { school-id: uint, date: uint }
  { present: uint, absent: uint, total: uint }
)

(define-map teacher-assignments
  { teacher: principal, school-id: uint }
  bool
)

(define-map attendance-by-student
  { student-id: uint, date: uint }
  bool
)

(define-map audit-logs
  uint
  {
    auditor: principal,
    record-id: uint,
    timestamp: uint,
    result: bool
  }
)

(define-read-only (get-attendance-record (id uint))
  (map-get? attendance-records id)
)

(define-read-only (get-daily-summary (school-id uint) (date uint))
  (map-get? daily-attendance { school-id: school-id, date: date })
)

(define-read-only (get-student-attendance (student-id uint) (date uint))
  (map-get? attendance-by-student { student-id: student-id, date: date })
)

(define-read-only (get-teacher-assignment (teacher principal) (school-id uint))
  (map-get? teacher-assignments { teacher: teacher, school-id: school-id })
)

(define-read-only (get-audit-log (id uint))
  (map-get? audit-logs id)
)

(define-private (validate-school (school-id uint))
  (if (> school-id u0)
      (ok true)
      (err ERR-INVALID-SCHOOL))
)

(define-private (validate-student (student-id uint))
  (if (> student-id u0)
      (ok true)
      (err ERR-INVALID-STUDENT))
)

(define-private (validate-date (date uint))
  (if (and (>= date (- block-height u30)) (<= date block-height))
      (ok true)
      (err ERR-INVALID-DATE))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-teacher (teacher principal))
  (if (not (is-eq teacher 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-INVALID-TEACHER))
)

(define-private (validate-status (status bool))
  (ok true)
)

(define-private (validate-hash (h (buff 32)))
  (if (is-eq (len h) u32)
      (ok true)
      (err ERR-INVALID-HASH))
)

(define-private (validate-location (loc (string-utf8 100)))
  (if (<= (len loc) u100)
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-proof (p (optional (buff 64))))
  (match p proof
    (if (is-eq (len proof) u64)
        (ok true)
        (err ERR-INVALID-PROOF))
    (ok true))
)

(define-private (validate-batch-size (size uint))
  (if (<= size (var-get max-batch-size))
      (ok true)
      (err ERR-BATCH-LIMIT-EXCEEDED))
)

(define-public (set-teacher-registry (contract principal))
  (begin
    (try! (validate-teacher contract))
    (asserts! (is-none (var-get teacher-registry-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set teacher-registry-contract (some contract))
    (ok true)
  )
)

(define-public (set-student-registry (contract principal))
  (begin
    (try! (validate-teacher contract))
    (asserts! (is-none (var-get student-registry-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set student-registry-contract (some contract))
    (ok true)
  )
)

(define-public (set-school-registry (contract principal))
  (begin
    (try! (validate-teacher contract))
    (asserts! (is-none (var-get school-registry-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set school-registry-contract (some contract))
    (ok true)
  )
)

(define-public (assign-teacher-to-school (teacher principal) (school-id uint))
  (begin
    (asserts! (is-some (var-get school-registry-contract)) (err ERR-NOT-AUTHORIZED))
    (try! (validate-teacher teacher))
    (try! (validate-school school-id))
    (map-set teacher-assignments { teacher: teacher, school-id: school-id } true)
    (ok true)
  )
)

(define-public (record-attendance (school-id uint) (student-id uint) (date uint) (status bool) (hash (buff 32)) (location (string-utf8 100)) (proof (optional (buff 64))))
  (let ((next-id (var-get next-record-id))
        (teacher-reg (var-get teacher-registry-contract))
        (student-reg (var-get student-registry-contract))
        (school-reg (var-get school-registry-contract)))
    (asserts! (is-some teacher-reg) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-some student-reg) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-some school-reg) (err ERR-NOT-AUTHORIZED))
    (try! (validate-school school-id))
    (try! (validate-student student-id))
    (try! (validate-date date))
    (try! (validate-status status))
    (try! (validate-hash hash))
    (try! (validate-location location))
    (try! (validate-proof proof))
    (asserts! (unwrap-panic (get-teacher-assignment tx-sender school-id)) (err ERR-TEACHER-NOT-ASSIGNED))
    (asserts! (is-none (map-get? attendance-by-student { student-id: student-id, date: date })) (err ERR-ALREADY-RECORDED))
    (map-set attendance-records next-id
      {
        school-id: school-id,
        date: date,
        student-id: student-id,
        status: status,
        timestamp: block-height,
        teacher: tx-sender,
        hash: hash,
        location: location,
        proof: proof
      }
    )
    (map-set attendance-by-student { student-id: student-id, date: date } status)
    (let ((summary (default-to { present: u0, absent: u0, total: u0 } (map-get? daily-attendance { school-id: school-id, date: date }))))
      (if status
          (map-set daily-attendance { school-id: school-id, date: date }
            { present: (+ (get present summary) u1), absent: (get absent summary), total: (+ (get total summary) u1) })
          (map-set daily-attendance { school-id: school-id, date: date }
            { present: (get present summary), absent: (+ (get absent summary) u1), total: (+ (get total summary) u1) }))
    )
    (var-set next-record-id (+ next-id u1))
    (print { event: "attendance-recorded", id: next-id })
    (ok next-id)
  )
)

(define-public (batch-record-attendance (entries (list 50 { school-id: uint, student-id: uint, date: uint, status: bool, hash: (buff 32), location: (string-utf8 100), proof: (optional (buff 64)) })))
  (let ((size (len entries)))
    (try! (validate-batch-size size))
    (fold process-batch-entry entries (ok u0))
  )
)

(define-private (process-batch-entry (entry { school-id: uint, student-id: uint, date: uint, status: bool, hash: (buff 32), location: (string-utf8 100), proof: (optional (buff 64)) }) (acc (response uint uint)))
  (match acc count
    (let ((res (record-attendance (get school-id entry) (get student-id entry) (get date entry) (get status entry) (get hash entry) (get location entry) (get proof entry))))
      (match res id (ok (+ count u1)) err (err err)))
    (err acc))
)

(define-public (audit-record (record-id uint))
  (let ((record (map-get? attendance-records record-id))
        (next-audit-id (len (map-keys audit-logs))))
    (match record r
      (begin
        (try! (stx-transfer? (var-get audit-fee) tx-sender (as-contract tx-sender)))
        (asserts! (>= (get timestamp r) (- block-height (var-get record-retention-days))) (err ERR-RECORD-EXPIRED))
        (map-set audit-logs next-audit-id
          {
            auditor: tx-sender,
            record-id: record-id,
            timestamp: block-height,
            result: true
          }
        )
        (print { event: "audit-performed", id: next-audit-id })
        (ok true)
      )
      (err ERR-ALREADY-RECORDED)
    )
  )
)

(define-public (get-record-count)
  (ok (var-get next-record-id))
)

(define-public (verify-attendance (student-id uint) (date uint))
  (ok (map-get? attendance-by-student { student-id: student-id, date: date }))
)