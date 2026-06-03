from django.urls import path
from .views import RegisterMedecinView

urlpatterns = [
    path('register/', RegisterMedecinView.as_view(), name='register-medecin'),
]