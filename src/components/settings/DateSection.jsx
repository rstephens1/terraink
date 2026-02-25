function formatDate(dateValue) {
  if (!dateValue) {
    return "";
  }

  const parsed = new Date(`${dateValue}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return dateValue;
  }

  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  });
}

export default function DateSection({
  form,
  onChange,
  availableDates,
  isLoadingDates,
}) {
  return (
    <section className="panel-block">
      <h2>Date Filter</h2>
      <label>
        Date (as-of)
        <input
          className="form-control-tall"
          type="date"
          name="selectedDate"
          value={form.selectedDate}
          onChange={onChange}
          min={availableDates[0] || undefined}
          max={availableDates[availableDates.length - 1] || undefined}
          disabled={isLoadingDates}
          required
        />
      </label>
      <label>
        Available data dates
        <select
          className="form-control-tall"
          name="selectedDate"
          value={form.selectedDate}
          onChange={onChange}
          disabled={isLoadingDates || availableDates.length === 0}
        >
          {availableDates.map((dateValue) => (
            <option key={dateValue} value={dateValue}>
              {formatDate(dateValue)}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
