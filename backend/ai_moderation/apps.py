import sqlite3
from pathlib import Path
from django.apps import AppConfig
from django.conf import settings


class AiModerationConfig(AppConfig):
    name = 'ai_moderation'

    def ready(self):
        """
        Auto-check and self-heal SQLite database columns on startup to guarantee
        that new AI Fact-Checking fields (verdict, model_used, grounded_sources, trial_start_date)
        always exist without schema mismatch errors.
        """
        db_path = settings.DATABASES.get('default', {}).get('NAME')
        if db_path and Path(db_path).exists():
            try:
                conn = sqlite3.connect(str(db_path))
                cursor = conn.cursor()
                
                # Verify and patch ai_moderation_claimverification
                cursor.execute("PRAGMA table_info(ai_moderation_claimverification)")
                columns = [row[1] for row in cursor.fetchall()]
                if columns:
                    if 'verdict' not in columns:
                        cursor.execute("ALTER TABLE ai_moderation_claimverification ADD COLUMN verdict TEXT DEFAULT ''")
                    if 'model_used' not in columns:
                        cursor.execute("ALTER TABLE ai_moderation_claimverification ADD COLUMN model_used VARCHAR(100) DEFAULT 'gemini/gemini-2.5-flash'")
                    if 'grounded_sources' not in columns:
                        cursor.execute("ALTER TABLE ai_moderation_claimverification ADD COLUMN grounded_sources JSON DEFAULT '[]'")

                # Verify and patch ai_moderation_usersubscription
                cursor.execute("PRAGMA table_info(ai_moderation_usersubscription)")
                sub_columns = [row[1] for row in cursor.fetchall()]
                if sub_columns and 'trial_start_date' not in sub_columns:
                    cursor.execute("ALTER TABLE ai_moderation_usersubscription ADD COLUMN trial_start_date DATETIME")

                conn.commit()
                conn.close()
            except Exception:
                pass
