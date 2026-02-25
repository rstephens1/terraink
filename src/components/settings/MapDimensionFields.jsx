export default function MapDimensionFields({
  form,
  minPosterCm,
  maxPosterCm,
  onChange,
  onNumericFieldBlur,
}) {
  return (
    <div className="map-dimension-fields">
      <div className="map-size-fields-row">
        <label>
          Width (cm)
          <input
            className="form-control-tall"
            name="width"
            type="number"
            min={minPosterCm}
            max={maxPosterCm}
            step="any"
            value={form.width}
            onChange={onChange}
            onBlur={onNumericFieldBlur}
          />
        </label>
        <label>
          Height (cm)
          <input
            className="form-control-tall"
            name="height"
            type="number"
            min={minPosterCm}
            max={maxPosterCm}
            step="any"
            value={form.height}
            onChange={onChange}
            onBlur={onNumericFieldBlur}
          />
        </label>
      </div>
    </div>
  );
}
