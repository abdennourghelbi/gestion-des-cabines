from django.urls import path
from .views import (
    CreateRendezVousView,
    CancelRendezVousView,
    LiveQueueTodayView,
    PlanningRendezVousView,
    ReportRendezVousView,
    UpdateQueueStatusView,
    ReorderQueueView
)

urlpatterns = [
  #urls
    path('create/', CreateRendezVousView.as_view(), name='create-rdv'),
    path('cancel/<int:rdv_id>/', CancelRendezVousView.as_view(), name='cancel-rdv'),
    path('report/<int:rdv_id>/', ReportRendezVousView.as_view(), name='report-rdv'),
    path('live-queue/', LiveQueueTodayView.as_view(), name='live-queue-today'),
    path('planning/', PlanningRendezVousView.as_view(), name='planning-rdv'),
    path('update-status/<int:queue_id>/', UpdateQueueStatusView.as_view(), name='update-queue-status'),
    path('reorder-queue/', ReorderQueueView.as_view(), name='reorder-queue'),
]