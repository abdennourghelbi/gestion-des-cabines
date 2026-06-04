from django.urls import path
from .views import CreateRendezVousView, CancelRendezVousView, LiveQueueTodayView, PlanningRendezVousView, ReportRendezVousView

urlpatterns = [
  #urls
    path('create/', CreateRendezVousView.as_view(), name='create-rdv'),
    path('cancel/<int:rdv_id>/', CancelRendezVousView.as_view(), name='cancel-rdv'),
    path('report/<int:rdv_id>/', ReportRendezVousView.as_view(), name='report-rdv'),
    path('live-queue/', LiveQueueTodayView.as_view(), name='live-queue-today'),
    path('planning/', PlanningRendezVousView.as_view(), name='planning-rdv'),
]