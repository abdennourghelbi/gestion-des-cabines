from django.urls import path
from .views import DepenseListCreateView, DoctorFinanceStatsView

urlpatterns = [
    path('depenses/', DepenseListCreateView.as_view(), name='depense-list-create'),
    path('stats/', DoctorFinanceStatsView.as_view(), name='doctor-finance-stats'),
]
