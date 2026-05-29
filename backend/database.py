import os
from dotenv import load_dotenv

load_dotenv()

MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017/zeroshell")

# Try to connect to MongoDB, fall back to in-memory if unavailable
_db_available = False
db = None
users_collection = None
servers_collection = None
deployments_collection = None

try:
    from pymongo import MongoClient
    import pymongo
    client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=3000)
    # Test connection
    client.server_info()
    db = client["zeroshell"]
    users_collection = db["users"]
    servers_collection = db["servers"]
    deployments_collection = db["deployments"]
    users_collection.create_index("email", unique=True)
    servers_collection.create_index([("user_id", 1), ("ssh_ip", 1)])
    _db_available = True
    print("[DB] MongoDB connected successfully")
except Exception as e:
    print(f"[DB] MongoDB unavailable ({e}), using in-memory store")
    _db_available = False


# --- In-memory fallback store ---
class InMemoryCollection:
    def __init__(self):
        self._data = {}
        self._counter = 0

    def _new_id(self):
        import uuid
        return str(uuid.uuid4())

    def find_one(self, query, projection=None):
        for doc in self._data.values():
            if all(doc.get(k) == v for k, v in query.items() if not k.startswith("$")):
                return dict(doc)
        return None

    def find(self, query=None, projection=None):
        results = []
        query = query or {}
        for doc in self._data.values():
            if all(doc.get(k) == v for k, v in query.items()):
                results.append(dict(doc))
        return results

    def insert_one(self, doc):
        new_id = self._new_id()
        doc = dict(doc)
        doc["_id"] = new_id
        # Check unique email constraint
        if "email" in doc:
            for existing in self._data.values():
                if existing.get("email") == doc["email"]:
                    raise Exception("Duplicate email")
        self._data[new_id] = doc

        class Result:
            inserted_id = new_id
        return Result()

    def update_one(self, query, update, upsert=False):
        for key, doc in self._data.items():
            if all(doc.get(k) == v for k, v in query.items()):
                if "$set" in update:
                    self._data[key].update(update["$set"])
                return
        if upsert:
            new_doc = dict(query)
            if "$set" in update:
                new_doc.update(update["$set"])
            new_id = self._new_id()
            new_doc["_id"] = new_id
            self._data[new_id] = new_doc

    def create_index(self, *args, **kwargs):
        pass  # no-op for in-memory


if not _db_available:
    users_collection = InMemoryCollection()
    servers_collection = InMemoryCollection()
    deployments_collection = InMemoryCollection()
