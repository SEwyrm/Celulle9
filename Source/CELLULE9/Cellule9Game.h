#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "Cellule9Game.generated.h"

class UBoxComponent;
class UCameraComponent;
class UProceduralMeshComponent;
class UPointLightComponent;
class UAudioComponent;
class ACellule9World;

UCLASS()
class ACellule9Door : public AActor
{
    GENERATED_BODY()
public:
    ACellule9Door();
    virtual void BeginPlay() override;
    void Unlock();
    virtual void Tick(float DeltaSeconds) override;
private:
    UPROPERTY() USceneComponent* Root;
    UPROPERTY() UBoxComponent* Leaves[2];
    float OpenAmount = 0.f;
    bool bOpening = false;
};

UCLASS()
class ACellule9Terminal : public AActor
{
    GENERATED_BODY()
public:
    ACellule9Terminal();
    void Setup(int32 InStage, ACellule9World* InWorld, int32 InRelay=-1);
    void Interact();
    FString Prompt() const;
private:
    UPROPERTY() UBoxComponent* HitBox;
    UPROPERTY() UProceduralMeshComponent* Mesh;
    int32 Stage = 0;
    int32 Relay = -1;
    TWeakObjectPtr<ACellule9World> Director;
};

UCLASS()
class ACellule9World : public AActor
{
    GENERATED_BODY()
public:
    ACellule9World();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    void Activate(int32 Stage);
    void ActivateRelay(int32 Relay);
    bool RelayActive(int32 Relay) const;
    bool Ready(int32 InStage) const;
    int32 CurrentStage() const { return Stage; }
    FString Objective() const;
    FString Chapter() const;
    FString Transmission() const;
    bool Completed() const { return Stage >= 3; }
private:
    UPROPERTY() USceneComponent* Root;
    UPROPERTY() TArray<ACellule9Door*> Doors;
    UPROPERTY() TArray<UPointLightComponent*> Lamps;
    UPROPERTY() UAudioComponent* Ambience;
    UPROPERTY() UProceduralMeshComponent* Echo;
    bool EchoSeen[3] = {false,false,false};
    float EchoTime = 0.f;
    float StageTime = 0.f;
    bool Relays[3] = {false,false,false};
    FString Feedback;
    float FeedbackTime = -100.f;
    int32 Stage = 0;
    float LightClock = 0.f;
    void BuildCar(int32 Index);
    void CollisionBox(FVector Position, FVector Extent);
};

UCLASS()
class ACellule9Pawn : public ACharacter
{
    GENERATED_BODY()
public:
    ACellule9Pawn();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
    FString FocusPrompt() const;
    FVector2D MoveTouchOrigin = FVector2D::ZeroVector;
    FVector2D MoveTouchPosition = FVector2D::ZeroVector;
    bool bMoveTouch = false;
    bool bTouchUI = false;
private:
    UPROPERTY() UCameraComponent* Camera;
    TWeakObjectPtr<ACellule9Terminal> Focus;
    TWeakObjectPtr<AActor> HouseFocus;
    float TraceClock = 0.f;
    int32 MoveFinger = -1;
    int32 LookFinger = -1;
    FVector2D LookLast = FVector2D::ZeroVector;
    bool bUseHeld = false;
    void Forward(float V);
    void Right(float V);
    void Yaw(float V);
    void Pitch(float V);
    void Use();
    void TouchTick(float Dt);
};

UCLASS()
class ACellule9HUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
private:
    TWeakObjectPtr<ACellule9World> Director;
};

UCLASS()
class ACellule9GameMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    ACellule9GameMode();
    virtual void StartPlay() override;
    virtual void RestartPlayer(AController* NewPlayer) override;
};
