# Face Access System

Face recognition access control using **Dlib** (68 facial landmarks + ResNet embeddings).

## Project structure

```
Face_Detection/
├── Dlib/              # Model weights & training pipeline (existing)
├── backend/           # FastAPI — user CRUD, face enrollment, verify
├── frontend/          # React dashboard — Admin & Users tabs
└── README.md
```

## Features

### Admin tab
- **Users CRUD**: Create, edit, delete registered users
- **Name** field required
- **Capture** or **Upload** toggle when adding/editing face
- Face converted to **128-d embedding** from 68 landmark keypoints (stored in **MongoDB**)

### Users tab
- Live **mirror camera** for face-forward capture
- Verifies against registered embeddings
- **Access granted** only for known faces (distance &lt; 0.6)
- **Access denied** for unknown / unregistered faces

## Setup

### 1. Install Dlib (Windows)

From project root, pick your Python version wheel:

```powershell
cd D:\Face_Detection\Dlib
python -m pip install dlib-20.0.0-cp312-cp312-win_amd64.whl
```

Or run the auto installer:

```powershell
python util/autoInstallDlib.py
```

### 2. MongoDB

Install and start MongoDB locally, or use MongoDB Atlas.

Default connection (`backend/.env`):

```
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB=face_detection
MONGODB_COLLECTION=users
```

### 3. Backend

```powershell
cd D:\Face_Detection\backend
python -m pip install -r requirements.txt
python -m uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

On first run, split `shape_predictor` weight parts are merged automatically.

### 4. Frontend

```powershell
cd D:\Face_Detection\frontend
npm install
npm run dev
```

Open **http://localhost:5173**

## API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users` | List users |
| POST | `/api/users` | Create (form: name, image) |
| PUT | `/api/users/{id}` | Update |
| DELETE | `/api/users/{id}` | Delete |
| POST | `/api/verify` | Verify face for access |

## Workflow

1. **Admin** → Add User → enter name → choose **Capture** or **Upload** → save face
2. **Users** → capture face at kiosk → system compares to stored embeddings
3. Match → access granted; no match → rejected
