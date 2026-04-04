"""
fetch.py — Fetch raw event documents from MongoDB for a given journey.

Requirements: 6.1, 6.4
"""
from typing import List

import pymongo

from config.settings import settings


def fetch_events(journey: str) -> List[dict]:
    """
    Fetch all events for the specified journey from the 'events' collection.

    Always scopes by journey — never returns events from other journeys.

    Args:
        journey: The journey name to filter events by.

    Returns:
        List of raw event documents as dicts.
    """
    client = pymongo.MongoClient(settings.MONGODB_URI)
    try:
        db = client.get_default_database()
        collection = db["events"]
        cursor = collection.find({"journey": journey})
        return list(cursor)
    finally:
        client.close()
