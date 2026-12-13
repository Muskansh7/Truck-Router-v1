"""
Models for the truck routing application.
"""
from django.db import models
from django.contrib.auth.models import User
import uuid


class RouteRequest(models.Model):
    """Store user route requests for history/analytics."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    origin = models.CharField(max_length=255)
    destination = models.CharField(max_length=255)
    departure_time = models.DateTimeField()
    load_weight_lbs = models.IntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.origin} → {self.destination} ({self.departure_time})"


class RouteOption(models.Model):
    """Store calculated route options."""
    RISK_LEVELS = [
        ('LOW', 'Low'),
        ('MODERATE', 'Moderate'),
        ('HIGH', 'High'),
        ('SEVERE', 'Severe'),
        ('NO_TRAVEL', 'No Travel'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    request = models.ForeignKey(RouteRequest, on_delete=models.CASCADE, related_name='routes')
    name = models.CharField(max_length=100)  # e.g., "Fastest", "Balanced", "Safest"
    distance_miles = models.FloatField()
    duration_hours = models.FloatField()
    geometry = models.JSONField()  # GeoJSON LineString
    checkpoints = models.JSONField()  # List of checkpoint data
    severe_miles = models.FloatField(default=0)
    high_miles = models.FloatField(default=0)
    moderate_miles = models.FloatField(default=0)
    low_miles = models.FloatField(default=0)
    no_travel_miles = models.FloatField(default=0)
    avg_risk_score = models.FloatField(default=0)
    is_recommended = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-is_recommended', 'severe_miles', 'high_miles', 'avg_risk_score', 'duration_hours']

    def __str__(self):
        return f"{self.request} - {self.name}"


class WeatherCheckpoint(models.Model):
    """Store weather data at each checkpoint."""
    RISK_LEVELS = [
        ('LOW', 'Low'),
        ('MODERATE', 'Moderate'),
        ('HIGH', 'High'),
        ('SEVERE', 'Severe'),
        ('NO_TRAVEL', 'No Travel'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    route = models.ForeignKey(RouteOption, on_delete=models.CASCADE, related_name='weather_checkpoints')
    sequence = models.IntegerField()
    latitude = models.FloatField()
    longitude = models.FloatField()
    miles_from_start = models.FloatField()
    eta = models.DateTimeField()
    wind_speed_mph = models.FloatField()
    rain_in_per_hr = models.FloatField()
    snow_in_per_hr = models.FloatField()
    wind_risk = models.CharField(max_length=20, choices=RISK_LEVELS)
    rain_risk = models.CharField(max_length=20, choices=RISK_LEVELS)
    snow_risk = models.CharField(max_length=20, choices=RISK_LEVELS)
    overall_risk = models.CharField(max_length=20, choices=RISK_LEVELS)
    load_adjusted_risk = models.CharField(max_length=20, choices=RISK_LEVELS)

    class Meta:
        ordering = ['route', 'sequence']

    def __str__(self):
        return f"{self.route} - Checkpoint {self.sequence}"