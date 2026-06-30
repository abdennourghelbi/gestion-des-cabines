from django.urls import path
from .views import (\n    PublicAvailabilityView, PublicCreateRendezVousView, PublicLiveQueueView, PublicTrackerView,
    PublicAvailabilityView, PublicCreateRendezVousView, PublicLiveQueueView, PublicTrackerView,
    CreateRendezVousView,
    CancelRendezVousView,
    LiveQueueTodayView,
    PlanningRendezVousView,
    ReportRendezVousView,
    UpdateQueueStatusView,
    ReorderQueueView,
    TerminateAppointmentView,
    PayAppointmentView,
    PatientListView,       # الرابط الجديد لقائمة المرضى
    PatientDetailView,
    CalendarDataView,       # الرابط الجديد للتقويم
    MedicamentListCreateView,
    MedicamentDeleteView,
    AnalyseListCreateView,
    AnalyseDeleteView,
    OrdonnanceCreateListView,
    ConsultationListCreateView,
    ConsultationUpdateView,
    ConsultationMetricLabelsView
)

urlpatterns = [
    path('create/', CreateRendezVousView.as_view(), name='create-rdv'),
    path('cancel/<int:rdv_id>/', CancelRendezVousView.as_view(), name='cancel-rdv'),
    path('report/<int:rdv_id>/', ReportRendezVousView.as_view(), name='report-rdv'),
    path('live-queue/', LiveQueueTodayView.as_view(), name='live-queue-today'),
    path('planning/', PlanningRendezVousView.as_view(), name='planning-rdv'),
    path('update-status/<int:queue_id>/', UpdateQueueStatusView.as_view(), name='update-queue-status'),
    path('reorder-queue/', ReorderQueueView.as_view(), name='reorder-queue'),
    path('terminate/<int:rdv_id>/', TerminateAppointmentView.as_view(), name='terminate-rdv'),
    path('pay/<int:rdv_id>/', PayAppointmentView.as_view(), name='pay-rdv'),
    
    # روابط الدياغرام الجديدة:
    path('patients-list/', PatientListView.as_view(), name='patients-list'),
    path('patients/<int:pk>/', PatientDetailView.as_view(), name='patient-detail'),
    
    # رابط التقويم:
    path('calendar-data/', CalendarDataView.as_view(), name='calendar-data'),

    # دليل الأدوية والوصفات الطبية:
    path('medicaments/', MedicamentListCreateView.as_view(), name='medicament-list-create'),
    path('medicaments/<int:pk>/', MedicamentDeleteView.as_view(), name='medicament-delete'),
    
    # دليل التحاليل:
    path('analyses/', AnalyseListCreateView.as_view(), name='analyse-list-create'),
    path('analyses/<int:pk>/', AnalyseDeleteView.as_view(), name='analyse-delete'),
    
    path('patients/<int:patient_id>/ordonnances/', OrdonnanceCreateListView.as_view(), name='ordonnance-list-create'),
    
    # الاستشارات:
    path('consultation-metrics/labels/', ConsultationMetricLabelsView.as_view(), name='consultation-metric-labels'),
    path('patients/<int:patient_id>/consultations/', ConsultationListCreateView.as_view(), name='consultation-list-create'),
    path('consultations/<int:pk>/', ConsultationUpdateView.as_view(), name='consultation-update'),

    # Public APIs
    path('public/availability/', PublicAvailabilityView.as_view(), name='public-availability'),
    path('public/create/', PublicCreateRendezVousView.as_view(), name='public-create'),
    path('public/live-queue/', PublicLiveQueueView.as_view(), name='public-live-queue'),
    path('public/tracker/<int:pk>/', PublicTrackerView.as_view(), name='public-tracker'),

    # Public APIs
    path('public/availability/', PublicAvailabilityView.as_view(), name='public-availability'),
    path('public/create/', PublicCreateRendezVousView.as_view(), name='public-create'),
    path('public/live-queue/', PublicLiveQueueView.as_view(), name='public-live-queue'),
    path('public/tracker/<int:pk>/', PublicTrackerView.as_view(), name='public-tracker'),
]


