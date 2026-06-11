from django.urls import path
from .views import DepenseListCreateView, FinanceStatsView, FinanceReportView

urlpatterns = [
    path('depenses/', DepenseListCreateView.as_view(), name='depense-list-create'), 
    path('stats/',    FinanceStatsView.as_view(),      name='finance-stats'),
    path('report/',   FinanceReportView.as_view(),     name='finance-report'),
]