"use client";

export default function StartProjectButton() {
  return (
    <button
      type="submit"
      name="confirm"
      value="approve-live-intake"
      className="nf-button w-full justify-center sm:w-auto"
      onClick={event => {
        const form = event.currentTarget.form;
        if (!form?.checkValidity()) return;
        const fields = new FormData(form);
        const service = form.querySelector("select")?.selectedOptions[0]?.text;
        if (!window.confirm(["Start this project?", service, fields.get("brief")].join("\n\n"))) {
          event.preventDefault();
        }
      }}
    >
      Start project
    </button>
  );
}
