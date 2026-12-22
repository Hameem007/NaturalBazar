"""support tickets: admin reply

Revision ID: b3f1c2d4e5a6
Revises: 582affd9eddc
"""
from alembic import op
import sqlalchemy as sa


revision = 'b3f1c2d4e5a6'
down_revision = '582affd9eddc'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('support_tickets', sa.Column('admin_reply', sa.Text(), nullable=True))
    op.add_column('support_tickets', sa.Column('replied_at', sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column('support_tickets', 'replied_at')
    op.drop_column('support_tickets', 'admin_reply')
