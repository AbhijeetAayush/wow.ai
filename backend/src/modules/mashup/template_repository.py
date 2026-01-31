"""
Repository for mashup arrangement templates.
"""

from typing import Dict, Any, List
from datetime import datetime, timezone
from core.repository import BaseRepository


class MashupTemplateRepository(BaseRepository):
    def __init__(self):
        super().__init__("mashup_templates")

    def list_templates(self) -> List[Dict[str, Any]]:
        result = self.db.table(self.table_name).select("*").order("name").execute()
        return result.data or []

    def create_template(self, name: str, description: str, config: Dict[str, Any]) -> Dict[str, Any]:
        payload = {
            "name": name,
            "description": description,
            "config": config or {},
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        return self.create(payload)
