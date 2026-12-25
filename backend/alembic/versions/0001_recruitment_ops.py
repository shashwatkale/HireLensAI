"""Extend schema for jobs, shortlisting, contacts, communications, interviews, and auth.

Revision ID: 0001_recruitment_ops
Revises:
Create Date: 2026-12-25 11:20:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "0001_recruitment_ops"
down_revision = None
branch_labels = None
depends_on = None


def _table_exists(inspector: sa.Inspector, table_name: str) -> bool:
    return table_name in inspector.get_table_names()


def _column_exists(
    inspector: sa.Inspector,
    table_name: str,
    column_name: str,
) -> bool:
    return any(
        col["name"] == column_name for col in inspector.get_columns(table_name)
    )


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if not _table_exists(inspector, "hr_users"):
        op.create_table(
            "hr_users",
            sa.Column("id", sa.String(length=36), primary_key=True),
            sa.Column("email", sa.String(length=255), nullable=False),
            sa.Column("full_name", sa.String(length=255), nullable=False),
            sa.Column("role", sa.String(length=30), nullable=False),
            sa.Column("password_hash", sa.String(length=255), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_hr_users_email", "hr_users", ["email"], unique=True)

    if not _table_exists(inspector, "candidates"):
        op.create_table(
            "candidates",
            sa.Column("id", sa.String(length=36), primary_key=True),
            sa.Column("filename", sa.String(length=255), nullable=False),
            sa.Column("file_hash", sa.String(length=64), nullable=True),
            sa.Column("stored_path", sa.String(length=500), nullable=True),
            sa.Column("full_name", sa.String(length=255), nullable=True),
            sa.Column("headline", sa.String(length=255), nullable=True),
            sa.Column("profile", sa.JSON(), nullable=False),
            sa.Column("processing_status", sa.String(length=30), nullable=False),
            sa.Column(
                "retention_expires_at",
                sa.DateTime(timezone=True),
                nullable=True,
            ),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index(
            "ix_candidates_file_hash",
            "candidates",
            ["file_hash"],
            unique=True,
        )
    else:
        for col_name, col_type in [
            ("file_hash", sa.String(length=64)),
            ("stored_path", sa.String(length=500)),
            ("full_name", sa.String(length=255)),
            ("headline", sa.String(length=255)),
            ("retention_expires_at", sa.DateTime(timezone=True)),
        ]:
            if not _column_exists(inspector, "candidates", col_name):
                op.add_column(
                    "candidates",
                    sa.Column(col_name, col_type, nullable=True),
                )
        existing_indexes = {
            idx["name"] for idx in inspector.get_indexes("candidates")
        }
        if "ix_candidates_file_hash" not in existing_indexes:
            op.create_index(
                "ix_candidates_file_hash",
                "candidates",
                ["file_hash"],
                unique=True,
            )

    if not _table_exists(inspector, "evaluation_audit"):
        op.create_table(
            "evaluation_audit",
            sa.Column("id", sa.String(length=36), primary_key=True),
            sa.Column("thread_id", sa.String(length=36), nullable=True),
            sa.Column("candidate_id", sa.String(length=36), nullable=True),
            sa.Column("actor_id", sa.String(length=100), nullable=False),
            sa.Column("action", sa.String(length=50), nullable=False),
            sa.Column("feedback", sa.Text(), nullable=False),
            sa.Column("details", sa.JSON(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index(
            "ix_evaluation_audit_thread_id",
            "evaluation_audit",
            ["thread_id"],
        )
        op.create_index(
            "ix_evaluation_audit_candidate_id",
            "evaluation_audit",
            ["candidate_id"],
        )
    else:
        op.alter_column(
            "evaluation_audit",
            "thread_id",
            existing_type=sa.String(length=36),
            nullable=True,
        )

    if not _table_exists(inspector, "jobs"):
        op.create_table(
            "jobs",
            sa.Column("id", sa.String(length=36), primary_key=True),
            sa.Column("title", sa.String(length=255), nullable=False),
            sa.Column("description", sa.Text(), nullable=False),
            sa.Column("criteria", sa.JSON(), nullable=False),
            sa.Column("status", sa.String(length=30), nullable=False),
            sa.Column("created_by", sa.String(length=100), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_jobs_status", "jobs", ["status"])

    if not _table_exists(inspector, "recruitment_runs"):
        op.create_table(
            "recruitment_runs",
            sa.Column("thread_id", sa.String(length=36), primary_key=True),
            sa.Column(
                "job_id",
                sa.String(length=36),
                sa.ForeignKey("jobs.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("job_title", sa.String(length=255), nullable=False),
            sa.Column("status", sa.String(length=50), nullable=False),
            sa.Column("created_by", sa.String(length=100), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index(
            "ix_recruitment_runs_job_id",
            "recruitment_runs",
            ["job_id"],
        )
        op.create_index(
            "ix_recruitment_runs_status",
            "recruitment_runs",
            ["status"],
        )

    if not _table_exists(inspector, "candidate_evaluations"):
        op.create_table(
            "candidate_evaluations",
            sa.Column("id", sa.String(length=36), primary_key=True),
            sa.Column("thread_id", sa.String(length=36), nullable=False),
            sa.Column(
                "job_id",
                sa.String(length=36),
                sa.ForeignKey("jobs.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column(
                "candidate_id",
                sa.String(length=36),
                sa.ForeignKey("candidates.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("evidence_match_score", sa.Float(), nullable=False),
            sa.Column("assessments", sa.JSON(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index(
            "ix_candidate_evaluations_thread_id",
            "candidate_evaluations",
            ["thread_id"],
        )
        op.create_index(
            "ix_candidate_evaluations_job_id",
            "candidate_evaluations",
            ["job_id"],
        )
        op.create_index(
            "ix_candidate_evaluations_candidate_id",
            "candidate_evaluations",
            ["candidate_id"],
        )

    if not _table_exists(inspector, "candidate_shortlists"):
        op.create_table(
            "candidate_shortlists",
            sa.Column("id", sa.String(length=36), primary_key=True),
            sa.Column(
                "candidate_id",
                sa.String(length=36),
                sa.ForeignKey("candidates.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "job_id",
                sa.String(length=36),
                sa.ForeignKey("jobs.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("thread_id", sa.String(length=36), nullable=True),
            sa.Column("decision", sa.String(length=30), nullable=False),
            sa.Column("shortlisted_by", sa.String(length=100), nullable=False),
            sa.Column("comments", sa.Text(), nullable=False),
            sa.Column("communication_status", sa.String(length=40), nullable=False),
            sa.Column("interview_status", sa.String(length=40), nullable=False),
            sa.Column("hr_notes", sa.Text(), nullable=False),
            sa.Column("shortlisted_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint(
                "candidate_id",
                "job_id",
                name="uq_shortlist_candidate_job",
            ),
        )
        op.create_index(
            "ix_candidate_shortlists_candidate_id",
            "candidate_shortlists",
            ["candidate_id"],
        )
        op.create_index(
            "ix_candidate_shortlists_job_id",
            "candidate_shortlists",
            ["job_id"],
        )
        op.create_index(
            "ix_candidate_shortlists_thread_id",
            "candidate_shortlists",
            ["thread_id"],
        )
        op.create_index(
            "ix_candidate_shortlists_decision",
            "candidate_shortlists",
            ["decision"],
        )

    if not _table_exists(inspector, "candidate_contacts"):
        op.create_table(
            "candidate_contacts",
            sa.Column("id", sa.String(length=36), primary_key=True),
            sa.Column(
                "candidate_id",
                sa.String(length=36),
                sa.ForeignKey("candidates.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("original_email", sa.String(length=255), nullable=True),
            sa.Column("original_phone", sa.String(length=64), nullable=True),
            sa.Column("original_location", sa.String(length=255), nullable=True),
            sa.Column("email", sa.String(length=255), nullable=True),
            sa.Column("phone", sa.String(length=64), nullable=True),
            sa.Column("location", sa.String(length=255), nullable=True),
            sa.Column("email_verified", sa.Boolean(), nullable=False),
            sa.Column("phone_verified", sa.Boolean(), nullable=False),
            sa.Column("extraction_status", sa.String(length=40), nullable=False),
            sa.Column("extraction_confidence", sa.String(length=20), nullable=False),
            sa.Column(
                "extracted_from_document_id",
                sa.String(length=255),
                nullable=True,
            ),
            sa.Column("extracted_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("manually_corrected", sa.Boolean(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index(
            "ix_candidate_contacts_candidate_id",
            "candidate_contacts",
            ["candidate_id"],
            unique=True,
        )

    if not _table_exists(inspector, "candidate_communications"):
        op.create_table(
            "candidate_communications",
            sa.Column("id", sa.String(length=36), primary_key=True),
            sa.Column(
                "candidate_id",
                sa.String(length=36),
                sa.ForeignKey("candidates.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "job_id",
                sa.String(length=36),
                sa.ForeignKey("jobs.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("template_type", sa.String(length=40), nullable=False),
            sa.Column("channel", sa.String(length=30), nullable=False),
            sa.Column("subject", sa.String(length=255), nullable=False),
            sa.Column("body", sa.Text(), nullable=False),
            sa.Column("status", sa.String(length=30), nullable=False),
            sa.Column("consent_confirmed", sa.Boolean(), nullable=False),
            sa.Column("created_by", sa.String(length=100), nullable=False),
            sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index(
            "ix_candidate_communications_candidate_id",
            "candidate_communications",
            ["candidate_id"],
        )
        op.create_index(
            "ix_candidate_communications_job_id",
            "candidate_communications",
            ["job_id"],
        )

    if not _table_exists(inspector, "candidate_interviews"):
        op.create_table(
            "candidate_interviews",
            sa.Column("id", sa.String(length=36), primary_key=True),
            sa.Column(
                "candidate_id",
                sa.String(length=36),
                sa.ForeignKey("candidates.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "job_id",
                sa.String(length=36),
                sa.ForeignKey("jobs.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("mode", sa.String(length=30), nullable=False),
            sa.Column("interviewer", sa.String(length=150), nullable=False),
            sa.Column("meeting_link", sa.String(length=500), nullable=True),
            sa.Column("status", sa.String(length=30), nullable=False),
            sa.Column("feedback", sa.Text(), nullable=False),
            sa.Column("next_action", sa.String(length=255), nullable=False),
            sa.Column("created_by", sa.String(length=100), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index(
            "ix_candidate_interviews_candidate_id",
            "candidate_interviews",
            ["candidate_id"],
        )
        op.create_index(
            "ix_candidate_interviews_job_id",
            "candidate_interviews",
            ["job_id"],
        )
        op.create_index(
            "ix_candidate_interviews_scheduled_at",
            "candidate_interviews",
            ["scheduled_at"],
        )
        op.create_index(
            "ix_candidate_interviews_status",
            "candidate_interviews",
            ["status"],
        )


def downgrade() -> None:
    op.drop_table("candidate_interviews")
    op.drop_table("candidate_communications")
    op.drop_table("candidate_contacts")
    op.drop_table("candidate_shortlists")
    op.drop_table("candidate_evaluations")
    op.drop_table("recruitment_runs")
    op.drop_table("jobs")
    op.drop_table("hr_users")
