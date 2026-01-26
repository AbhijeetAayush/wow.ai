# WOW Backend

FastAPI backend implementation following SOLID principles and design patterns.

## Architecture

### Structure
```
backend/
├── src/
│   ├── core/           # Core infrastructure
│   │   ├── config.py      # Configuration management (Singleton)
│   │   ├── database.py    # Database connection (Singleton)
│   │   ├── exceptions.py  # Custom exception hierarchy
│   │   ├── middleware.py  # Exception handling
│   │   ├── repository.py  # Base repository (Template Method)
│   │   ├── security.py    # Authentication/Authorization (Strategy)
│   │   └── validators.py  # Input validation
│   ├── modules/        # Feature modules
│   │   ├── auth/          # Authentication module
│   │   │   ├── repository.py
│   │   │   ├── service.py
│   │   │   └── router.py
│   │   └── user/          # User management module
│   │       ├── repository.py
│   │       ├── service.py
│   │       └── router.py
│   ├── utils/          # Shared utilities
│   │   └── response.py    # Response builders (Builder pattern)
│   ├── app.py          # FastAPI application
│   └── handler.py      # Lambda handler
├── modules/            # Module templates
│   ├── auth/
│   │   └── template.yaml
│   └── user/
│       └── template.yaml
└── template.yaml       # Global template
```

## Design Patterns

### SOLID Principles
- **Single Responsibility**: Each class has one clear purpose
- **Open/Closed**: Extensible through inheritance and composition
- **Liskov Substitution**: Base classes can be replaced by subclasses
- **Interface Segregation**: Focused interfaces for specific needs
- **Dependency Inversion**: Depend on abstractions, not concretions

### Patterns Implemented
- **Singleton**: Config, DatabaseManager
- **Repository**: BaseRepository, UserRepository
- **Strategy**: SecurityService, PasswordHasher, TokenManager
- **Builder**: ResponseBuilder
- **Template Method**: BaseRepository CRUD operations
- **Factory**: get_config(), get_database(), get_security_service()

## Modules

### Auth Module
- POST `/auth/signup` - User registration
- POST `/auth/login` - User authentication
- GET `/auth/verify` - Token verification

### User Module
- GET `/users/me` - Get current user profile
- PUT `/users/me/profile` - Update user profile

## Development

### Local Development
```bash
cd backend
pip install -r requirements.txt
uvicorn src.app:app --reload
```

### AWS SAM Deployment
```bash
sam build
sam deploy --guided
```

## Environment Variables
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_KEY` - Supabase anon key
- `ALLOWED_ORIGIN` - CORS allowed origin
- `JWT_SECRET` - JWT signing secret
- `JWT_ALGORITHM` - JWT algorithm (default: HS256)
- `JWT_EXPIRATION` - Token expiration in seconds
