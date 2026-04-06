from fastapi import APIRouter, Header, HTTPException

from app.config import settings
from app.models import loader

router = APIRouter()


@router.post('/admin/models/reload')
async def reload_models(x_model_reload_key: str = Header(default='', alias='X-Model-Reload-Key')) -> dict:
    if settings.MODEL_RELOAD_KEY and x_model_reload_key != settings.MODEL_RELOAD_KEY:
        raise HTTPException(status_code=401, detail='Unauthorized')

    loader.load_models()
    return {
        'status': 'ok',
        'model_available': loader.model_available,
        'registry_size': len(loader.model_registry),
    }
