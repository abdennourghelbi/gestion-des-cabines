import threading
from rest_framework_simplejwt.authentication import JWTAuthentication

_thread_locals = threading.local()

def get_current_user():
    return getattr(_thread_locals, 'user', None)

class ThreadLocalUserMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        user = getattr(request, 'user', None)
        if not user or user.is_anonymous:
            header = request.headers.get('Authorization')
            if header and header.startswith('Bearer '):
                try:
                    auth = JWTAuthentication()
                    raw_token = header.split(' ')[1]
                    validated_token = auth.get_validated_token(raw_token)
                    user = auth.get_user(validated_token)
                except Exception:
                    pass
        
        _thread_locals.user = user
        try:
            response = self.get_response(request)
        finally:
            if hasattr(_thread_locals, 'user'):
                del _thread_locals.user
        return response
