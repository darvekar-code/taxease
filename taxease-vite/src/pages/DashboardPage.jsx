import { PageHeading, StatusBadge, WorkspaceButton } from "./workspace-ui";

function getTaxpayerName(taxpayer, email) {
  const normalizedFields = Object.fromEntries(
    Object.entries(taxpayer).map(([key, value]) => [
      key.toLowerCase().replace(/[^a-z0-9]/g, ""),
      value,
    ]),
  );
  const directName =
    normalizedFields.fullname ??
    normalizedFields.taxpayername ??
    normalizedFields.name;

  if (typeof directName === "string" && directName.trim()) {
    return directName;
  }

  const firstAndLastName = [
    normalizedFields.firstname,
    normalizedFields.lastname,
  ].filter((part) => typeof part === "string" && part.trim());

  return firstAndLastName.length > 0 ? firstAndLastName.join(" ") : email;
}

function formatTaxpayerValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function DashboardPage({ email, taxpayer, documents, goToPage }) {
  const recentDocuments = documents.slice(0, 3);
  const taxpayerFields = Object.entries(taxpayer);
  const displayName = getTaxpayerName(taxpayer, email);
  const taxpayerEmail =
    taxpayerFields.find(([key]) => key.toLowerCase() === "email")?.[1] ?? email;

  return (
    <>
      <PageHeading
        step="OVERVIEW"
        title={`Welcome, ${displayName}`}
        description="Manage documents, review extracted information and prepare a tax return."
      >
        <WorkspaceButton onClick={() => goToPage("upload")}>
          ＋ Upload documents
        </WorkspaceButton>
      </PageHeading>

      <div className="workspace-grid workspace-stats">
        <article className="workspace-card">
          Documents uploaded
          <div className="workspace-stat">{documents.length}</div>
          <span className="workspace-small green">Returned from database</span>
        </article>
        <article className="workspace-card">
          Taxpayer record
          <div className="workspace-stat">Loaded</div>
          <span className="workspace-small green">From PostgreSQL</span>
        </article>
        <article className="workspace-card">
          Values returned
          <div className="workspace-stat">{taxpayerFields.length}</div>
          <span className="workspace-small green">Taxpayer columns</span>
        </article>
        <article className="workspace-card">
          Account email
          <div className="workspace-email-value">{taxpayerEmail}</div>
          <span className="workspace-small">Sample account</span>
        </article>
      </div>

      <div className="workspace-grid workspace-two-columns">
        <article className="workspace-card">
          <h2>Taxpayer details from the database</h2>
          <dl className="workspace-data-list">
            {taxpayerFields.map(([field, value]) => (
              <div className="workspace-data-row" key={field}>
                <dt>{field.replaceAll("_", " ")}</dt>
                <dd>{formatTaxpayerValue(value)}</dd>
              </div>
            ))}
          </dl>
        </article>

        <article className="workspace-card">
          <h2>Recent documents</h2>
          {recentDocuments.map((document) => (
            <div className="workspace-list-row" key={document.id}>
              <span>{document.name}</span>
              <StatusBadge
                variant={document.status === "Review" ? "amber" : "green"}
              >
                {document.status}
              </StatusBadge>
            </div>
          ))}
          <WorkspaceButton
            className="workspace-full-button"
            variant="alt"
            onClick={() => goToPage("upload")}
          >
            View documents
          </WorkspaceButton>
        </article>
      </div>

      <div className="workspace-notice">
        Connecting to ITR site requires government permission. For college
        project, it is not considered to buy that service. Illustrative
        prototype only. It does not connect to the Income Tax Department or
        submit a return.
      </div>
    </>
  );
}

export default DashboardPage;
