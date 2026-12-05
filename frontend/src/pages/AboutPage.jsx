import React from 'react';
import { Link } from 'react-router-dom';

function AboutPage() {
  const weights = [
    { label: 'Required Skills Match', weight: '50%', desc: 'Overlap against mandatory job skills' },
    { label: 'Preferred Skills Match', weight: '20%', desc: 'Bonus alignment with preferred skills' },
    { label: 'Experience Compatibility', weight: '15%', desc: 'Total years vs minimum required experience' },
    { label: 'Education Requirement', weight: '10%', desc: 'Degree & qualification alignment' },
    { label: 'Additional Info & Keywords', weight: '5%', desc: 'Projects, certifications, and domain keywords' },
  ];

  return (
    <div className="container-fluid ra-container-wide px-3 px-lg-4 px-xl-5 py-4 py-lg-5">
      <div className="ra-card p-4 p-lg-5">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
          <div>
            <span className="badge text-bg-primary bg-opacity-10 text-primary mb-2">
              System Architecture &amp; Transparency
            </span>
            <h1 className="h2 fw-bold mb-2">
              About Resume Analyzer and Job Matching System
            </h1>
            <p className="text-muted mb-0" style={{ maxWidth: '780px' }}>
              This web platform connects job seekers and administrators through a
              unified Python Flask REST API and Microsoft SQL Server database. Every
              resume score and job compatibility breakdown is fully explainable.
            </p>
          </div>
          <Link to="/" className="btn btn-outline-primary">
            <i className="bi bi-arrow-left me-2" aria-hidden="true" />
            Back to Home
          </Link>
        </div>

        <div className="row g-4">
          <div className="col-12 col-lg-5">
            <div className="p-4 bg-light border rounded-4 h-100">
              <h2 className="h5 fw-semibold mb-3">Approved Web Technology Stack</h2>
              <ul className="list-unstyled d-flex flex-column gap-3 mb-0 small">
                <li className="d-flex gap-3">
                  <i className="bi bi-window-desktop text-primary fs-5" aria-hidden="true" />
                  <div>
                    <div className="fw-semibold text-dark">Frontend Web Application</div>
                    <div className="text-muted">React 18, Vite 5, Bootstrap 5, React Router DOM, Axios</div>
                  </div>
                </li>
                <li className="d-flex gap-3">
                  <i className="bi bi-server text-primary fs-5" aria-hidden="true" />
                  <div>
                    <div className="fw-semibold text-dark">Backend REST API</div>
                    <div className="text-muted">Python 3, Flask 3, SQLAlchemy ORM, JWT Auth, PyMuPDF, python-docx</div>
                  </div>
                </li>
                <li className="d-flex gap-3">
                  <i className="bi bi-database text-primary fs-5" aria-hidden="true" />
                  <div>
                    <div className="fw-semibold text-dark">Relational Database</div>
                    <div className="text-muted">Microsoft SQL Server (ResumeAnalyzerDB) via PyODBC</div>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          <div className="col-12 col-lg-7">
            <div className="p-4 border rounded-4 h-100">
              <h2 className="h5 fw-semibold mb-3">Explainable Job Matching Weights</h2>
              <div className="table-responsive">
                <table className="table table-hover align-middle ra-table mb-0">
                  <thead>
                    <tr>
                      <th>Scoring Component</th>
                      <th>Weight</th>
                      <th>Evaluation Basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weights.map((item) => (
                      <tr key={item.label}>
                        <td className="fw-semibold">{item.label}</td>
                        <td>
                          <span className="badge text-bg-primary ra-tabular-nums">
                            {item.weight}
                          </span>
                        </td>
                        <td className="text-muted small">{item.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AboutPage;
