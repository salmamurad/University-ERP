import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Field, Modal, Select } from "./ui.jsx";

export function FormModal({
  open,
  onClose,
  title,
  description,
  onSubmit,
  submitting = false,
  error,
  submitLabel = "Save",
  children,
  size = "md",
}) {
  const formId = useId();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size={size}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={submitting}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} className="form-stack" noValidate>
        {error ? <div className="form-error-banner">{error}</div> : null}
        {children}
      </form>
    </Modal>
  );
}

export function EntitySelect({
  label,
  error,
  required,
  hint,
  value,
  onChange,
  queryKey,
  queryFn,
  getOption,
  placeholder = "Select an option",
  disabled = false,
  allowEmpty = true,
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey,
    queryFn,
    enabled: !disabled,
  });

  const options = (data?.data ?? []).map(getOption);

  return (
    <Field label={label} error={error} required={required} hint={hint}>
      <Select
        value={value === undefined || value === null ? "" : String(value)}
        onChange={(event) => {
          const next = event.target.value;
          if (next === "") {
            onChange("");
            return;
          }
          const numeric = Number(next);
          onChange(Number.isNaN(numeric) ? next : numeric);
        }}
        disabled={disabled || isLoading}
      >
        {allowEmpty ? <option value="">{isLoading ? "Loading..." : placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
      {isError ? <p className="field-hint error-text">Could not load options.</p> : null}
    </Field>
  );
}
