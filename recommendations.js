export function getRecommendations(db, job, date) {
  return db.prepare(`
    SELECT c.id, c.name,
      EXISTS (
        SELECT 1 FROM customers customer
        WHERE customer.id = ? AND customer.regular_cleaner_id = c.id
      ) AS is_regular,
      (SELECT COUNT(*) FROM jobs j WHERE j.cleaner_id = c.id AND j.job_date = ? AND j.status != 'cancelled') AS job_count
    FROM cleaners c
    WHERE c.active = 1
      AND c.id != ?
      AND EXISTS (SELECT 1 FROM cleaner_skills s WHERE s.cleaner_id = c.id AND s.service_type = ?)
      AND EXISTS (
        SELECT 1 FROM cleaner_areas ca
        JOIN customers customer ON customer.area_id = ca.area_id
        WHERE ca.cleaner_id = c.id AND customer.id = ?
      )
      AND NOT EXISTS (
        SELECT 1 FROM cleaner_absences a WHERE a.cleaner_id = c.id AND a.absence_date = ?
      )
      AND NOT EXISTS (
        SELECT 1 FROM jobs busy
        WHERE busy.cleaner_id = c.id AND busy.job_date = ? AND busy.status != 'cancelled'
          AND time(busy.start_time) < time(?, '+30 minutes')
          AND time(busy.end_time) > time(?, '-30 minutes')
      )
    ORDER BY is_regular DESC, job_count ASC, c.name ASC
  `).all(
    job.customer_id, date, job.original_cleaner_id ?? job.cleaner_id, job.service_type,
    job.customer_id, date, date, job.end_time, job.start_time,
  );
}
