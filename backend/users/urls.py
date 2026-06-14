from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import AddSecretaireView, CustomTokenObtainPairView, RegisterMedecinView, ActivityLogListView, SecretaireStatsView, ProfileUpdateView

urlpatterns = [
    path('register/', RegisterMedecinView.as_view(), name='register-medecin'),
    path('login/', CustomTokenObtainPairView.as_view(), name='login'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('add-secretaire/', AddSecretaireView.as_view(), name='add-secretaire'),
    path('activity-logs/', ActivityLogListView.as_view(), name='activity-logs'),
    path('secretaire-stats/', SecretaireStatsView.as_view(), name='secretaire-stats'),
    path('profile/', ProfileUpdateView.as_view(), name='profile-update'),
]